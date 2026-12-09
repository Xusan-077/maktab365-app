import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/types";
import { uploadErrorKey } from "./uploadErrors";

describe("uploadErrorKey", () => {
  it("backend kodlarini kalitga o'giradi", () => {
    expect(uploadErrorKey(new ApiError("x", 413, { code: "file_too_large" }))).toBe("tooLarge");
    expect(uploadErrorKey(new ApiError("x", 415, { code: "unsupported_type" }))).toBe("notPdf");
    expect(uploadErrorKey(new ApiError("x", 409, { code: "presentations_limit" }))).toBe("limit");
    expect(uploadErrorKey(new ApiError("x", 0, { code: "network_error" }))).toBe("network");
    expect(uploadErrorKey(new Error("boom"))).toBe("failed");
  });
});
