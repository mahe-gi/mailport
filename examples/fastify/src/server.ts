import { MailError, createMailer, smtp } from 'mailport';

console.log('MailPort — Fastify Plugin Pattern Example');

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

interface FastifySimResponse {
  status: number;
  payload: Record<string, unknown>;
}

async function simulateFastifyRoute(requestBody: {
  to: string;
  subject: string;
  text: string;
}): Promise<FastifySimResponse> {
  try {
    const result = await mailer.send({
      from: process.env.SMTP_FROM || 'noreply@example.com',
      to: requestBody.to,
      subject: requestBody.subject,
      text: requestBody.text,
    });
    return { status: 200, payload: { id: result.id, accepted: result.accepted.length } };
  } catch (err) {
    if (err instanceof MailError) {
      return { status: 400, payload: { error: err.message, code: err.code } };
    }
    return { status: 500, payload: { error: 'Internal Fastify Route Error' } };
  }
}

async function main(): Promise<void> {
  const res = await simulateFastifyRoute({
    to: 'user@example.com',
    subject: 'Fastify Server Test',
    text: 'MailPort Fastify integration pattern running cleanly.',
  });
  console.log('Simulated Fastify Result:', res);
}

main().catch(console.error);
