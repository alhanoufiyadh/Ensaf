export const testPort = Number(process.env.ENSAF_E2E_PORT ?? 3100);
export const welcomeSeen = {
  cookies: [],
  origins: [{ origin: `http://localhost:${testPort}`, localStorage: [{ name: "ensaf.intro.seen", value: "1" }] }],
};
