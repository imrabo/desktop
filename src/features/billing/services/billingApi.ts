import { apiClient } from "@/lib/api/client";

export interface SubscriptionPlan {
  id?: string;
  plan_id?: string;
  name?: string;
  description?: string;
  price?: number;
  currency?: string;
  [key: string]: unknown;
}
export interface Subscription {
  id?: string;
  plan_id?: string;
  status?: string;
  [key: string]: unknown;
}
export const billingApi = {
  plans: () => apiClient.get<SubscriptionPlan[]>("/subscriptions/plans"),
  checkout: (plan_id: string, billing_cycle: "monthly" | "yearly" = "monthly") =>
    apiClient.post<Record<string, unknown>>("/subscriptions/checkout", { plan_id, billing_cycle }),
  verify: (razorpay_order_id: string, razorpay_payment_id: string, razorpay_signature: string) =>
    apiClient.post<Subscription>("/subscriptions/verify", { razorpay_order_id, razorpay_payment_id, razorpay_signature }),
  current: () => apiClient.get<Subscription>("/subscriptions/me"),
};
