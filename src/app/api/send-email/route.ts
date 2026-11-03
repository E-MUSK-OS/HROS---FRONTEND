import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { secret, to, subject, html, text } = body;

    const expectedSecret =
      process.env.INTERNAL_EMAIL_SECRET ||
      process.env.JWT_SECRET ||
      'hros-secure-internal-relay-secret-2026';

    if (secret !== expectedSecret) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized email relay request' },
        { status: 401 }
      );
    }

    if (!to || !subject || (!html && !text)) {
      return NextResponse.json(
        { success: false, error: 'Missing required email fields (to, subject, content)' },
        { status: 400 }
      );
    }

    const smtpUser = process.env.SMTP_USER || '0107hros@gmail.com';
    const smtpPassword = process.env.SMTP_PASSWORD || 'jrdk cvnd ocag jwok';

    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: smtpUser,
        pass: smtpPassword,
      },
      connectionTimeout: 15000,
      greetingTimeout: 10000,
    });

    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || `HROS Workspace <${smtpUser}>`,
      to,
      subject,
      html,
      text,
    });

    return NextResponse.json({
      success: true,
      messageId: info.messageId,
    });
  } catch (err: any) {
    console.error('[Vercel SMTP Relay Error]:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'SMTP delivery failed on relay' },
      { status: 500 }
    );
  }
}

