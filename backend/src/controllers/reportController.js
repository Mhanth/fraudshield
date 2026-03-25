import PDFDocument from "pdfkit";
import Transaction from "../models/Transaction.js";

export const downloadFraudReport = async (req, res) => {
  try {
    const filter = {
      isFraud: true,
      ...(req.user.role === "merchant" ? { merchantId: req.user._id } : {})
    };

    const fraudTransactions = await Transaction.find(filter)
      .sort({ timestamp: -1 })
      .limit(500)
      .lean();

    const doc = new PDFDocument({ margin: 40 });
    const dateTag = new Date().toISOString().split("T")[0];

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=fraud-report-${dateTag}.pdf`);

    doc.pipe(res);

    doc.fontSize(18).text("FraudShield - Fraud Report", { align: "center" });
    doc.moveDown();
    doc.fontSize(11).text(`Generated: ${new Date().toLocaleString()}`);
    doc.text(`Total Fraud Transactions: ${fraudTransactions.length}`);
    doc.moveDown();

    fraudTransactions.forEach((tx, index) => {
      doc
        .fontSize(10)
        .text(
          `${index + 1}. TXN: ${tx.txnId} | Amount: ₹${tx.amount} | Score: ${(tx.fraudScore * 100).toFixed(1)}% | ${new Date(tx.timestamp).toLocaleString()}`
        );
    });

    doc.end();
  } catch (error) {
    return res.status(500).json({ message: "Failed to generate report", error: error.message });
  }
};
