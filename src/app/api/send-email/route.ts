import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import nodemailer from 'nodemailer';

export const dynamic = 'force-dynamic';

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(req: NextRequest) {
  try {
    const expectedSecret = process.env.INTERNAL_EMAIL_SECRET || process.env.JWT_SECRET;
    if (!expectedSecret) {
      return NextResponse.json(
        { success: false, error: 'Email relay secret is not configured' },
        { status: 503 }
      );
    }

    const body = await req.json();
    const { secret, to, subject, html, text } = body;

    if (typeof secret !== 'string' || !timingSafeMatch(secret, expectedSecret)) {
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

    const smtpUser = process.env.SMTP_USER;
    const smtpPassword = process.env.SMTP_PASSWORD;
    if (!smtpUser || !smtpPassword) {
      return NextResponse.json(
        { success: false, error: 'SMTP credentials are not configured' },
        { status: 503 }
      );
    }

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

