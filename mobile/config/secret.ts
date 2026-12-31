const { SAUCE } = process.env;
if (!SAUCE) throw new Error("SAUCE is not set. It signs the logins, use a long random string.");

export default SAUCE;
