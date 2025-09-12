import Queue from "bull";
import { sendEmail, EmailOptions } from "./email.service";

interface EmailJobData {
  type: string;
  data: EmailOptions;
}

const emailQueue = new Queue<EmailJobData>("email", {
  redis: { host: "localhost", port: 6379 },
});

// Add email to queue
export const addEmailToQueue = (emailOptions: EmailOptions) => {
  return emailQueue.add("send-email", {
    type: "send-email",
    data: emailOptions,
  });
};

// Process emails in background
emailQueue.process("send-email", async (job) => {
  const { data } = job.data;

  try {
    await sendEmail(data);
    console.log(`✅ Email sent to ${data.to}`);
  } catch (error) {
    console.error(`❌ Failed to send email to ${data.to}:`, error);
    throw error; // Will trigger retry mechanism
  }
});

// Handle queue events
emailQueue.on("completed", (job) => {
  console.log(`Email job ${job.id} completed`);
});

emailQueue.on("failed", (job, error) => {
  console.error(`Email job ${job?.id} failed:`, error);
});

export { emailQueue };
