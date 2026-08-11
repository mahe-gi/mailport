import { MailError, createMailer, smtp } from 'mailport';

console.log('MailPort — Next.js Route Handler Pattern Example');

const mailer = createMailer({
  transport: smtp({
    host: process.env.SMTP_HOST || '127.0.0.1',
    port: Number(process.env.SMTP_PORT) || 587,
    auth: {
      user: process.env.SMTP_USER || 'user',
      pass: process.env.SMTP_PASSWORD || 'pass',
    },
  }),
});

interface NextRouteSimResponse {
  status: number;
  json: Record<string, unknown>;
}

export async function POST(payload: {
  to: string;
  subject: string;
  text: string;
}): Promise<NextRouteSimResponse> {
  try {
    const result = await mailer.send({
      from: process.env.SMTP_FROM || 'noreply@example.com',
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
    });
    return { status: 200, json: { id: result.id, status: result.status } };
  } catch (err: unknown) {
    if (err instanceof MailError) {
      return { status: 400, json: { error: err.message, code: err.code } };
    }
    return { status: 500, json: { error: 'Internal Error' } };
  }
}

async function main(): Promise<void> {
  const res = await POST({
    to: 'user@example.com',
    subject: 'Next.js App Router Test',
    text: 'MailPort Next.js Route Handler pattern working.',
  });
  console.log('Simulated Next.js Route Response:', res);
}

main().catch(console.error);
