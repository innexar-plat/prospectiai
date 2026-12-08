import { NextRequest, NextResponse } from 'next/server';
import { assertAdminSession } from '@/lib/admin-api-helpers';
import { prisma } from '@/lib/prisma';

const CRM_PROVIDERS = new Set(['internal', 'rdstation', 'hubspot', 'agendor']);

/** GET /api/admin/auto-prospeccao/config?workspaceId=... */
export async function GET(req: NextRequest) {
  const authResult = await assertAdminSession();
  if (authResult instanceof NextResponse) return authResult;

  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get('workspaceId');
  if (!workspaceId) return NextResponse.json({ error: 'workspaceId required' }, { status: 400 });

  const config = await prisma.autoProspeccaoConfig.findUnique({ where: { workspaceId } });
  if (!config) {
    return NextResponse.json({ error: 'Este workspace ainda não tem auto-prospecção configurada.' }, { status: 404 });
  }

  return NextResponse.json({ data: config });
}

/** PATCH /api/admin/auto-prospeccao/config?workspaceId=... */
export async function PATCH(req: NextRequest) {
  const authResult = await assertAdminSession();
  if (authResult instanceof NextResponse) return authResult;

  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get('workspaceId');
  if (!workspaceId) return NextResponse.json({ error: 'workspaceId required' }, { status: 400 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const allowedFields = [
    'isActive',
    'searchIntervalHours',
    'analyzeDelayMinutes',
    'maxLeadsPerRun',
    'maxEmailsPerDay',
    'maxCrmPushPerDay',
    'hotScoreMin',
    'warmScoreMin',
    'crmAutoSend',
    'crmProvider',
    'crmOwnerUserId',
    'emailAutoSend',
    'emailStepIntervalHours',
    'scheduleTimeStart',
    'scheduleTimeEnd',
    'scheduleDays',
    'useSystemSender',
    'replyToEmail',
    'senderName',
  ] as const;

  const data: Record<string, unknown> = {};
  for (const field of allowedFields) {
    if (field in body) {
      data[field] = body[field];
    }
  }

  if (
    'crmProvider' in data &&
    data.crmProvider != null &&
    (typeof data.crmProvider !== 'string' || !CRM_PROVIDERS.has(data.crmProvider))
  ) {
    return NextResponse.json({ error: 'Provider CRM inválido' }, { status: 400 });
  }

  if ('emailStepIntervalHours' in data) {
    const hours = Number(data.emailStepIntervalHours);
    if (!Number.isFinite(hours) || hours < 24 || hours > 720) {
      return NextResponse.json({ error: 'Intervalo entre etapas deve ficar entre 24 e 720 horas' }, { status: 400 });
    }
    data.emailStepIntervalHours = Math.round(hours);
  }
  if ('replyToEmail' in data) {
    const v = typeof data.replyToEmail === 'string' ? data.replyToEmail.trim() : '';
    if (v && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v)) {
      return NextResponse.json({ error: 'replyToEmail inválido' }, { status: 400 });
    }
    data.replyToEmail = v || null;
  }
  if ('senderName' in data) {
    const v = typeof data.senderName === 'string' ? data.senderName.replace(/[<>"]/g, '').trim().slice(0, 60) : '';
    data.senderName = v || null;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
  }

  const updated = await prisma.autoProspeccaoConfig.update({
    where: { workspaceId },
    data,
  });

  return NextResponse.json({ data: updated });
}
