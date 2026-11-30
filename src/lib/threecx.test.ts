import { describe, expect, it } from "vitest";
import { isMissed, parseCsv, rowsToCalls, sheetCsvUrl } from "./threecx";

describe("3CX sheet", () => {
  it("builds the CSV export link with the sheet tab", () => {
    expect(sheetCsvUrl("https://docs.google.com/spreadsheets/d/1RoFkRhq3vSPBH1WC-Ja7wip9jjEg6QpxaPzlRW06QO0/edit#gid=42")).toBe("https://docs.google.com/spreadsheets/d/1RoFkRhq3vSPBH1WC-Ja7wip9jjEg6QpxaPzlRW06QO0/export?format=csv&gid=42");
    expect(sheetCsvUrl("https://example.com")).toBeNull();
  });
  it("reads rows once each and keys the client phone", () => {
    const rows = parseCsv('Call Time,From,To,Direction,Status,Talking\n30.11.2026 10:05,"+996 555 123 456",101,Inbound,Answered,00:01:10\n30.11.2026 10:05,"+996 555 123 456",101,Inbound,Answered,00:01:10\n30.11.2026 11:00,102,0700111222,Outbound,Unanswered,0\n');
    const calls = rowsToCalls(rows);
    expect(calls).toHaveLength(2);
    expect(calls[0]).toMatchObject({ phone_key: "555123456", talk_sec: 70, call_time: "2026-11-30T04:05:00.000Z" });
    expect(calls[1]?.phone_key).toBe("700111222");
  });
  it("reads the clinic 3CX sheet with separate date and time", () => {
    const calls = rowsToCalls(parseCsv("Дата,Время,Направление,Номер клиента,Имя клиента,Сотрудник,Доб.\n30.11.2026,8:50,Входящий,0998 181 875,,Тынаев Искендер,209\n"));
    expect(calls[0]).toMatchObject({ call_time: "2026-11-30T02:50:00.000Z", phone_key: "998181875", agent: "Тынаев Искендер" });
  });
  it("counts missed calls", () => {
    expect(isMissed({ status: "Unanswered", talk_sec: null })).toBe(true);
    expect(isMissed({ status: "Answered", talk_sec: 0 })).toBe(false);
    expect(isMissed({ status: null, talk_sec: 0 })).toBe(true);
  });
});
