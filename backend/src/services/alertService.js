import nodemailer from "nodemailer";
import twilio from "twilio";
import FraudAlert from "../models/FraudAlert.js";
import { emitAlert } from "./socketService.js";

const createTransporter = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    return null;
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    secure: false,
    auth: { user: SMTP_USER, pass: SMTP_PASS }
  });
};

const getTwilioClient = () => {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN } = process.env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN) {
    return null;
  }

  return twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
};

export const triggerFraudAlerts = async (transaction) => {
  const message = `Fraud alert: ${transaction.txnId} scored ${(transaction.fraudScore * 100).toFixed(1)}%`;

  emitAlert({
    id: transaction._id,
    txnId: transaction.txnId,
    message,
    fraudScore: transaction.fraudScore,
    status: transaction.status,
    amount: transaction.amount,
    sender: transaction.sender,
    receiver: transaction.receiver,
    timestamp: transaction.timestamp,
    location: transaction.location
  });

  await FraudAlert.create({
    transactionId: transaction._id,
    recipientRole: "admin",
    message,
    channel: "socket"
  });

  const transporter = createTransporter();
  if (transporter && process.env.ALERT_EMAIL_FROM && process.env.ALERT_EMAIL_TO) {
    await transporter.sendMail({
      from: process.env.ALERT_EMAIL_FROM,
      to: process.env.ALERT_EMAIL_TO,
      subject: `Fraud Alert - ${transaction.txnId}`,
      text: message
    });

    await FraudAlert.create({
      transactionId: transaction._id,
      recipientRole: "admin",
      message,
      channel: "email"
    });
  }

  const twilioClient = getTwilioClient();
  if (twilioClient && process.env.TWILIO_FROM && process.env.TWILIO_TO) {
    await twilioClient.messages.create({
      from: process.env.TWILIO_FROM,
      to: process.env.TWILIO_TO,
      body: message
    });

    await FraudAlert.create({
      transactionId: transaction._id,
      recipientRole: "admin",
      message,
      channel: "sms"
    });
  }
};
