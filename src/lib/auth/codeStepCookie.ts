import { cookies } from "next/headers";
import {
  CODE_STEP_COOKIE,
  codeStepCookieOptions,
  decodeCodeStep,
  encodeCodeStep,
  type CodeStepData,
  type CodeStepPage,
} from "./emailCode";

const production = () => process.env.NODE_ENV === "production";

/** Remembers who the code step is for (10 minutes). Server actions only. */
export async function setCodeStep(page: CodeStepPage, data: CodeStepData): Promise<void> {
  (await cookies()).set(CODE_STEP_COOKIE, encodeCodeStep(data), codeStepCookieOptions(page, production()));
}

/** Server actions only (a page cannot change cookies). */
export async function clearCodeStep(page: CodeStepPage): Promise<void> {
  (await cookies()).set(CODE_STEP_COOKIE, "", codeStepCookieOptions(page, production(), 0));
}

/** The step for this page, or null when missing, expired or malformed (the cookie is only sent to its own path). */
export async function readCodeStep(): Promise<CodeStepData | null> {
  return decodeCodeStep((await cookies()).get(CODE_STEP_COOKIE)?.value);
}
