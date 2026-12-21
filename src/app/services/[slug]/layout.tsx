import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { demoServices } from "@/lib/demo-data";

export const metadata: Metadata = {
  title: "Salon service",
  description: "Explore salon service details, pricing and available stylists with BookWise.",
};

export default async function ServiceLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const service = process.env.DATABASE_URL
    ? await prisma.service.findFirst({ where: { slug, active: true }, select: { id: true } })
    : demoServices.find(item => item.slug === slug);
  if (!service) notFound();
  return children;
}
