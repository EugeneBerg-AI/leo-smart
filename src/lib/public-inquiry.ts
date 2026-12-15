// Спільні константи публічної форми заявки (і для браузера, і для сервера — без секретів).

export const FORM_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat"] as const;
export const FORM_PARTS = ["morning", "afternoon", "evening"] as const;

export type FormDay = (typeof FORM_DAYS)[number];
export type FormPart = (typeof FORM_PARTS)[number];

// Помилки полів, які сервер повертає формі (лише коди — без даних клієнтки)
export type PublicFieldError = "name" | "phone" | "instagram" | "consent" | "message";
export type PublicFormError = "rate_limited" | "server" | "captcha";

export type PublicInquiryState = {
  ok: boolean;
  errors: Partial<Record<PublicFieldError, true>>;
  formError: PublicFormError | null;
};

export const LIMITS = {
  name: 100,
  message: 2000,
  instagram: 100,
  utm: 100,
} as const;
