import { describe, expect, it } from "vitest";
import {
  ACCOUNT_DELETED_NOTICE,
  DELETE_ACCOUNT_ERRORS,
  accountNoticeFor,
  deleteAccountMessage,
  isDeleteConfirmed,
  isUserAlreadyGone,
} from "../deleteAccount";

describe("deleteAccount contract", () => {
  it("confirms only an exact true", () => {
    expect(isDeleteConfirmed({ confirm: true })).toBe(true);
    for (const b of [null, undefined, {}, { confirm: "true" }, { confirm: 1 }, "x"]) expect(isDeleteConfirmed(b)).toBe(false);
  });

  it("maps codes to fixed messages and unknown input to a plain failure", () => {
    expect(deleteAccountMessage("too_many")).toBe(DELETE_ACCOUNT_ERRORS.too_many);
    expect(deleteAccountMessage("toString")).toBe(DELETE_ACCOUNT_ERRORS.delete_failed);
    expect(deleteAccountMessage(undefined)).toBe(DELETE_ACCOUNT_ERRORS.delete_failed);
  });

  it("shows the notice only for the known query value", () => {
    expect(accountNoticeFor("deleted")).toBe(ACCOUNT_DELETED_NOTICE);
    for (const v of ["x", undefined, ["deleted"], "<b>"]) expect(accountNoticeFor(v)).toBeNull();
  });

  it("recognises an auth user that is already gone", () => {
    expect(isUserAlreadyGone({ status: 404 })).toBe(true);
    expect(isUserAlreadyGone({ code: "user_not_found" })).toBe(true);
    expect(isUserAlreadyGone({ status: 500 })).toBe(false);
    expect(isUserAlreadyGone(null)).toBe(false);
  });
});
