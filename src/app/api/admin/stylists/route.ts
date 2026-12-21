import { hash } from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";
import { createAdminStylistPostHandler } from "@/lib/admin-stylist-handler";
export async function GET(){if((await auth())?.user?.role!=="ADMIN")return jsonError("Admin access is required.",403,"FORBIDDEN");try{return jsonOk({stylists:await prisma.user.findMany({where:{role:"STYLIST"},select:{id:true,name:true,email:true,phone:true,image:true,bio:true,active:true,services:{include:{service:{select:{id:true,name:true}}}},workingHours:true},orderBy:{name:"asc"}})});}catch(e){return jsonError(safeMessage(e),500,"STYLIST_LIST_ERROR");}}
export const POST = createAdminStylistPostHandler({
  authenticate: auth,
  emailExists: async (email) => Boolean(await prisma.user.findUnique({ where: { email }, select: { id: true } })),
  hashPassword: (password) => hash(password, 12),
  createStylist: async ({ name, email, phone, bio, passwordHash, serviceIds }, actorId) => prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name,
        email,
        phone,
        bio,
        passwordHash,
        role: "STYLIST",
        services: { create: serviceIds.map((serviceId) => ({ service: { connect: { id: serviceId } } })) },
      },
      select: { id: true, name: true, email: true, phone: true, bio: true },
    });
    await tx.auditLog.create({ data: { actorId, action: "STYLIST_CREATED", entity: "User", entityId: user.id } });
    return user;
  }),
  safeErrorMessage: safeMessage,
});
