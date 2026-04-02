import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { Resend } from 'resend';
import dotenv from 'dotenv';

dotenv.config();

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API endpoint to notify professor
  app.post('/api/notify-professor', async (req, res) => {
    const { professorEmail, professorName, subject, department } = req.body;

    if (!professorEmail) {
      return res.status(400).json({ error: 'Professor email is required' });
    }

    console.log(`[Notification] Attempting to notify ${professorName} (${professorEmail}) about a new student in ${subject}`);

    if (!resend) {
      console.warn('[Notification] RESEND_API_KEY is not set. Email not sent.');
      return res.json({ success: true, message: 'Notification logged (Email simulation)' });
    }

    try {
      const { data, error } = await resend.emails.send({
        from: 'UniTrack <onboarding@resend.dev>',
        to: [professorEmail],
        subject: `New Student Access: ${subject}`,
        html: `
          <div style="font-family: sans-serif; padding: 20px; color: #334155;">
            <h1 style="color: #4f46e5;">New Student Access</h1>
            <p>Hello Professor <strong>${professorName}</strong>,</p>
            <p>A student has just accessed your course portal for <strong>${subject}</strong> in the <strong>${department}</strong> department.</p>
            <p>You can manage your lessons and view updates at UniTrack.</p>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 12px; color: #94a3b8;">This is an automated notification from UniTrack.</p>
          </div>
        `,
      });

      if (error) {
        console.error('[Notification] Resend Error:', error);
        return res.status(500).json({ error: 'Failed to send email' });
      }

      res.json({ success: true, data });
    } catch (err) {
      console.error('[Notification] Internal Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // API endpoint to confirm onboarding
  app.post('/api/confirm-onboarding', async (req, res) => {
    const { professorEmail, professorName, subject, department } = req.body;

    if (!professorEmail) {
      return res.status(400).json({ error: 'Professor email is required' });
    }

    console.log(`[Onboarding] Sending confirmation to ${professorName} (${professorEmail})`);

    if (!resend) {
      console.warn('[Onboarding] RESEND_API_KEY is not set. Email not sent.');
      return res.json({ success: true, message: 'Onboarding confirmation logged (Email simulation)' });
    }

    try {
      const { data, error } = await resend.emails.send({
        from: 'UniTrack <onboarding@resend.dev>',
        to: [professorEmail],
        subject: 'UniTrack Profile Setup Confirmed',
        html: `
          <div style="font-family: sans-serif; padding: 20px; color: #334155;">
            <h1 style="color: #4f46e5;">Welcome to UniTrack!</h1>
            <p>Hello Professor <strong>${professorName}</strong>,</p>
            <p>Your profile has been successfully set up for <strong>${subject}</strong> in the <strong>${department}</strong> department.</p>
            <p>You can now start tracking your daily lessons and sharing them with your students.</p>
            <div style="margin-top: 30px; padding: 15px; background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0;">
              <h4 style="margin: 0 0 10px 0; color: #475569;">Quick Tips:</h4>
              <ul style="margin: 0; padding-left: 20px; font-size: 14px;">
                <li>Click on any date in the calendar to add a lesson topic.</li>
                <li>Your students can find your course by searching for your department and subject.</li>
                <li>You will receive an email notification whenever a student accesses your portal.</li>
              </ul>
            </div>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 12px; color: #94a3b8;">Thank you for using UniTrack to enhance academic communication.</p>
          </div>
        `,
      });

      if (error) {
        console.error('[Onboarding] Resend Error:', error);
        return res.status(500).json({ error: 'Failed to send confirmation email' });
      }

      res.json({ success: true, data });
    } catch (err) {
      console.error('[Onboarding] Internal Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
