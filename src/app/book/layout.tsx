import type { Metadata } from "next";
export const metadata: Metadata = { title: "Book an appointment", description: "Choose a salon service, stylist and available appointment time with BookWise." };
export default function BookingLayout({ children }: { children: React.ReactNode }) { return children; }
