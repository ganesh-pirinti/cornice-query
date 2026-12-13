import { describe, it, expect } from "vitest";
import {
  password,
  email,
  loginSchema,
  signupSchema,
  enquirySchema,
  chatSchema,
  safeUrl,
  buildSchema,
  REFERRAL_CODE,
} from "@/lib/validation";

describe("password", () => {
  it("accepts 10+ chars with a letter and a digit", () => {
    expect(password.safeParse("goodpass12").success).toBe(true);
  });
  it("rejects too short", () => {
    expect(password.safeParse("ab1").success).toBe(false);
  });
  it("rejects letters only or digits only", () => {
    expect(password.safeParse("abcdefghij").success).toBe(false);
    expect(password.safeParse("1234567890").success).toBe(false);
  });
});

describe("email", () => {
  it("lowercases and trims", () => {
    const r = email.safeParse("  Foo@Bar.COM ");
    expect(r.success && r.data).toBe("foo@bar.com");
  });
  it("rejects garbage", () => {
    expect(email.safeParse("not-an-email").success).toBe(false);
  });
});

describe("loginSchema / signupSchema", () => {
  it("logs in with any non-empty password", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
  });
  it("signup enforces a strong password", () => {
    expect(signupSchema.safeParse({ displayName: "Ana", email: "a@b.co", password: "weak" }).success).toBe(false);
    expect(signupSchema.safeParse({ displayName: "Ana", email: "a@b.co", password: "strongpass1" }).success).toBe(true);
  });
});

describe("safeUrl", () => {
  it("accepts https and root-relative paths", () => {
    expect(safeUrl.safeParse("https://example.com/x").success).toBe(true);
    expect(safeUrl.safeParse("/assets/a.webp").success).toBe(true);
  });
  it("rejects javascript:, protocol-relative and spaces", () => {
    expect(safeUrl.safeParse("javascript:alert(1)").success).toBe(false);
    expect(safeUrl.safeParse("//evil.com").success).toBe(false);
    expect(safeUrl.safeParse("http://insecure.com").success).toBe(false);
  });
});

describe("enquirySchema", () => {
  const base = { name: "Ana", email: "a@b.co", phone: "", projectType: "website", message: "Please build me a site.", website: "" };
  it("accepts a clean enquiry", () => {
    expect(enquirySchema.safeParse(base).success).toBe(true);
  });
  it("rejects a bad project type", () => {
    expect(enquirySchema.safeParse({ ...base, projectType: "spaceship" }).success).toBe(false);
  });
  it("rejects a too-short message", () => {
    expect(enquirySchema.safeParse({ ...base, message: "hi" }).success).toBe(false);
  });
});

describe("chatSchema", () => {
  it("accepts an alternating transcript ending with the visitor", () => {
    const r = chatSchema.safeParse({ messages: [{ role: "user", content: "Hi" }, { role: "assistant", content: "Hello" }, { role: "user", content: "What is CQ?" }] });
    expect(r.success).toBe(true);
  });
  it("rejects when the last message is the assistant's", () => {
    expect(chatSchema.safeParse({ messages: [{ role: "user", content: "Hi" }, { role: "assistant", content: "Hello" }] }).success).toBe(false);
  });
  it("rejects two user messages in a row", () => {
    expect(chatSchema.safeParse({ messages: [{ role: "user", content: "a" }, { role: "user", content: "b" }] }).success).toBe(false);
  });
  it("rejects more than 16 messages", () => {
    const many = Array.from({ length: 17 }, (_, i) => ({ role: i % 2 === 0 ? "user" : "assistant", content: "x" }));
    expect(chatSchema.safeParse({ messages: many }).success).toBe(false);
  });
});

describe("buildSchema", () => {
  const base = {
    number: "1", slug: "my-build", title: "A build", category: "UI/UX", summary: "A short summary.",
    stack: "HTML\nCSS", highlights: "One\nTwo", thumbFocus: "50% 50%",
    thumbUrl: "", posterUrl: "", previewUrl: "", reelUrl: "", exploreUrl: "", codeUrl: "", demoUrl: "",
    published: "on", sortOrder: "0",
  };
  it("accepts a valid build and splits newline lists", () => {
    const r = buildSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.stack).toEqual(["HTML", "CSS"]);
      expect(r.data.published).toBe(true);
    }
  });
  it("rejects a bad slug", () => {
    expect(buildSchema.safeParse({ ...base, slug: "Bad Slug!" }).success).toBe(false);
  });
  it("rejects a non-https reel link", () => {
    expect(buildSchema.safeParse({ ...base, reelUrl: "/local" }).success).toBe(false);
  });
});

describe("REFERRAL_CODE", () => {
  it("matches the CQ-XXXXXX format", () => {
    expect(REFERRAL_CODE.test("CQ-ABC234")).toBe(true);
    expect(REFERRAL_CODE.test("CQ-abc234")).toBe(false);
    expect(REFERRAL_CODE.test("XX-ABC234")).toBe(false);
  });
});
