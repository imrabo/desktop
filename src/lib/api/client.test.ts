import { afterEach, describe, expect, it, vi } from "vitest";

const axiosPost = vi.fn();

vi.mock("axios", () => {
  const create = () => ({
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  });

  return {
    default: {
      create,
      post: axiosPost,
    },
    AxiosError: class AxiosError extends Error {},
  };
});

describe("API URL normalization", () => {
  it.each([
    ["users", "/users"],
    ["/users", "/users"],
    ["/api/v1/users", "/users"],
    ["/api/v1/api/v1/users", "/users"],
    ["api/v1/api/v1/users", "/users"],
    ["/api/v1/api/v1", "/"],
    ["api/v1/users", "/users"],
    ["/api/v1/auth-user/login", "/auth-user/login"],
    ["/api/v1", "/"],
  ])("normalizes %s to %s", async (input, expected) => {
    const { buildApiUrl } = await import("./client");
    expect(buildApiUrl(input)).toBe(expected);
  });

  it("is idempotent for already-normalized request paths", async () => {
    const { buildApiUrl } = await import("./client");
    const normalized = buildApiUrl("/api/v1/api/v1/auth-user/login");

    expect(buildApiUrl(normalized)).toBe("/auth-user/login");
  });

  it("does not rewrite absolute URLs", async () => {
    const { buildApiUrl } = await import("./client");
    expect(buildApiUrl("https://identity.example.com/token")).toBe(
      "https://identity.example.com/token",
    );
  });
});

describe("API token response parsing", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("reads the direct OpenAPI TokenResponse", async () => {
    const { readTokenResponse } = await import("./client");
    expect(readTokenResponse({
      access_token: "direct-token",
      token_type: "bearer",
    })).toEqual({
      access_token: "direct-token",
      token_type: "bearer",
    });
  });

  it("reads a success envelope without losing the nested token", async () => {
    const { readTokenResponse } = await import("./client");
    expect(readTokenResponse({
      success: true,
      data: {
        access_token: "wrapped-token",
        token_type: "bearer",
      },
    })).toEqual({
      access_token: "wrapped-token",
      token_type: "bearer",
    });
  });

  it("does not mistake an unrelated success field for a response envelope", async () => {
    const { readTokenResponse } = await import("./client");
    expect(readTokenResponse({
      success: true,
      access_token: "token-with-extra-field",
      token_type: "bearer",
    })).toEqual({
      access_token: "token-with-extra-field",
      token_type: "bearer",
    });
  });

  it("rejects unsuccessful envelopes", async () => {
    const { readTokenResponse } = await import("./client");
    expect(() => readTokenResponse({
      success: false,
      message: "Authentication failed",
    })).toThrow("Authentication failed");
  });

  it("rejects missing or empty access tokens", async () => {
    const { readTokenResponse } = await import("./client");
    expect(() => readTokenResponse({ token_type: "bearer" })).toThrow(
      "The authentication service did not return an access token.",
    );
    expect(() => readTokenResponse({ access_token: "   " })).toThrow(
      "The authentication service did not return an access token.",
    );
  });
});
