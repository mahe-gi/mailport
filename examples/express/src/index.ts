import { MailError, createMailer, smtp } from 'mailport';

console.log('MailPort — Express.js Integration Pattern Example');

const mailer = createMailer({
  transport: smtp({
    host: process.env.SMTP_HOST || '127.0.0.1',
    port: Number(process.env.SMTP_PORT) || 587,
    tls: 'starttls',
    auth: {
      user: process.env.SMTP_USER || 'dummy_user',
      pass: process.env.SMTP_PASSWORD || 'dummy_pass',
    },
  }),
});

interface ExpressSimResponse {
  statusCode: number;
  body: Record<string, unknown>;
}

async function simulateExpressRouteHandler(body: {
  to: string;
  subject: string;
  text: string;
}): Promise<ExpressSimResponse> {
  try {
    const result = await mailer.send({
      from: process.env.SMTP_FROM || 'noreply@example.com',
      to: body.to,
      subject: body.subject,
      text: body.text,
    });
    return { statusCode: 200, body: { success: true, messageId: result.id } };
  } catch (err: unknown) {
    if (err instanceof MailError) {
      return {
        statusCode: 400,
        body: {
          error: err.message,
          code: err.code,
          category: err.category,
          retryable: err.retryable,
        },
      };
    }
    return { statusCode: 500, body: { error: 'Internal server error' } };
  }
}

async function main(): Promise<void> {
  const response = await simulateExpressRouteHandler({
    to: 'user@example.com',
    subject: 'Express Integration Test',
    text: 'MailPort Express pattern working cleanly.',
  });
  console.log('Simulated Express Response:', response);
}

main().catch(console.error);
