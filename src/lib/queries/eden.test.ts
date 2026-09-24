/**
 * eden.test.ts — the boundary helpers every API client leans on.
 *
 * Eden hands back `data` on a 2xx and `error.value` on a failure, never both, and
 * the error's shape is not guaranteed. These helpers read it without asserting,
 * so a renamed field or a missing status degrades to a default instead of
 * throwing. The cases below lock that contract: the message priority, the status
 * read, and which half of the tuple carries the body.
 */
import { describe, expect, it } from "bun:test";
import { ApiError } from "@/lib/api-client";
import { asApiError, edenBody, edenMessage, edenStatus, isRecord } from "./eden";

describe("isRecord", () => {
  it("accepts an object and rejects the primitives", () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord({ a: 1 })).toBe(true);
    expect(isRecord(null)).toBe(false);
    expect(isRecord(undefined)).toBe(false);
    expect(isRecord("x")).toBe(false);
    expect(isRecord(5)).toBe(false);
  });

  it("treats an array as a record, so a decoder still has to check its fields", () => {
    // An array is an object; the field decoders downstream are what reject it.
    expect(isRecord([])).toBe(true);
  });
});

describe("edenStatus", () => {
  it("reads a numeric status", () => {
    expect(edenStatus({ status: 403 })).toBe(403);
    expect(edenStatus({ status: 0 })).toBe(0);
  });

  it("returns undefined when the status is absent or not a number", () => {
    expect(edenStatus({ status: "403" })).toBeUndefined();
    expect(edenStatus({})).toBeUndefined();
    expect(edenStatus(null)).toBeUndefined();
    expect(edenStatus("boom")).toBeUndefined();
  });
});

describe("edenMessage", () => {
  it("is empty for a falsy error", () => {
    expect(edenMessage(null)).toBe("");
    expect(edenMessage(undefined)).toBe("");
    expect(edenMessage("")).toBe("");
  });

  it("prefers error, then message, then detail from the body", () => {
    expect(edenMessage({ value: { error: "e", message: "m", detail: "d" } })).toBe("e");
    expect(edenMessage({ value: { message: "m", detail: "d" } })).toBe("m");
    expect(edenMessage({ value: { detail: "d" } })).toBe("d");
  });

  it("skips an empty candidate and falls through to the status", () => {
    expect(edenMessage({ value: { error: "" }, status: 500 })).toBe("HTTP 500");
  });

  it("reports the status when the body carries no message", () => {
    expect(edenMessage({ status: 404 })).toBe("HTTP 404");
    expect(edenMessage({ value: "not a record", status: 404 })).toBe("HTTP 404");
  });

  it("falls back to a generic message with neither body nor status", () => {
    expect(edenMessage({})).toBe("Request failed");
    expect(edenMessage({ status: 0 })).toBe("Request failed");
  });
});

describe("asApiError", () => {
  it("carries the message, status and parsed body into an ApiError", () => {
    const err = asApiError({ status: 403, value: { error: "nope" } });
    expect(err).toBeInstanceOf(ApiError);
    expect(err.name).toBe("ApiError");
    expect(err.message).toBe("nope");
    expect(err.status).toBe(403);
    expect(err.data).toEqual({ error: "nope" });
  });

  it("degrades to defaults when the error is empty or absent", () => {
    const empty = asApiError({});
    expect(empty.message).toBe("Request failed");
    expect(empty.status).toBeUndefined();
    expect(empty.data).toBeUndefined();

    const absent = asApiError(null);
    expect(absent.message).toBe("");
    expect(absent.status).toBeUndefined();
  });
});

describe("edenBody", () => {
  it("returns the data record on a success", () => {
    expect(edenBody({ ok: true }, null)).toEqual({ ok: true });
  });

  it("reads error.value when data is absent", () => {
    expect(edenBody(null, { value: { error: "x" } })).toEqual({ error: "x" });
  });

  it("prefers data over the error body", () => {
    expect(edenBody({ ok: true }, { value: { error: "x" } })).toEqual({ ok: true });
  });

  it("is an empty record when neither half carries one", () => {
    expect(edenBody(null, null)).toEqual({});
    expect(edenBody(null, { value: "not a record" })).toEqual({});
    expect(edenBody(undefined, {})).toEqual({});
  });
});
