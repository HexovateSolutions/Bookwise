import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";
export async function GET(){const session=await auth();if(!session?.user||session.user.role!=="STYLIST")return jsonError("Stylist access is required.",403,"FORBIDDEN");try{const [workingHours,timeOff]=await Promise.all([prisma.workingHour.findMany({where:{stylistId:session.user.id},orderBy:{weekday:"asc"}}),prisma.timeOff.findMany({where:{stylistId:session.user.id,endsAt:{gt:new Date()}},orderBy:{startsAt:"asc"},take:50})]);return jsonOk({workingHours,timeOff});}catch(e){return jsonError(safeMessage(e),500,"SCHEDULE_READ_ERROR");}}
