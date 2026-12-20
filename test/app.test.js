const request = require("supertest");
const app = require("../src/app");

describe("API Data e Hora", () => {
  test("GET / deve retornar HTTP 200", async () => {
    const response = await request(app).get("/");

    expect(response.statusCode).toBe(200);
    expect(response.body.versao).toBe(require("../package.json").version);
    expect(response.body.pod).toBe(require("node:os").hostname());
  });

  test("GET /health deve retornar HTTP 200 e status OK", async () => {
    const response = await request(app).get("/health");

    expect(response.statusCode).toBe(200);
    expect(response.body.status).toBe("OK");
  });
});

describe("Horário do Recife", () => {
  afterEach(() => jest.useRealTimers());

  test.each([
    ["2026-01-02T01:30:00.000Z", "quinta-feira, 1 de janeiro de 2026", "22:30:00"],
    ["2026-01-02T03:00:00.000Z", "sexta-feira, 2 de janeiro de 2026", "00:00:00"],
  ])("GET / usa a data local para %s", async (iso, dia, hora) => {
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate"] });
    jest.setSystemTime(new Date(iso));

    const { body } = await request(app).get("/").expect(200);
    expect(body.iso).toBe(iso);
    expect(body.fusoHorario).toBe("America/Recife");
    expect(body.dataHora).toContain(dia);
    expect(body.dataHora).toContain(hora);
  });
});
