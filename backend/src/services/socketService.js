let ioServer = null;

export const setSocketServer = (io) => {
  ioServer = io;
};

export const emitAlert = (payload) => {
  if (!ioServer) {
    return;
  }

  ioServer.to("admin").emit("fraud-alert", payload);
  ioServer.to("merchant").emit("fraud-alert", payload);
};

export const emitTransaction = (payload) => {
  if (!ioServer) {
    return;
  }

  ioServer.to("admin").emit("transaction-feed", payload);
  ioServer.to("merchant").emit("transaction-feed", payload);
};
