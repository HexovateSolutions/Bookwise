import { randomBytes, createHash } from "node:crypto";
import mailTransport from "mail-transport";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateKey, requestAddress } from "@/lib/rate-limit";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";
import { authPolicy, passwordResetRequestInput } from "@/lib/auth-inputs";
import { publicOrigin } from "@/lib/public-origin";

const generic={message:"If an account matches that email, we’ll send a password reset link."};
export async function POST(request:Request){
  const body=passwordResetRequestInput.safeParse(await request.json().catch(()=>null));
  if(!body.success)return jsonError("Enter a valid email address.",422,"VALIDATION_ERROR");
  const email=body.data.email;
  try{
    const ip=rateKey(requestAddress(request)),emailHash=rateKey(email);
    const allowed=await Promise.all([checkRateLimit(`reset-ip:${ip}`,authPolicy.resetIpAttempts,authPolicy.resetWindowSeconds),checkRateLimit(`reset-email:${emailHash}`,authPolicy.resetEmailAttempts,authPolicy.resetWindowSeconds)]);
    if(!allowed.every(Boolean))return jsonError("Too many attempts. Please wait before trying again.",429,"RATE_LIMITED");
    if(!process.env.EMAIL_SERVER||!process.env.EMAIL_FROM)return jsonError("Password reset email is not configured yet. Please contact the salon.",503,"EMAIL_NOT_CONFIGURED");
    const user=await prisma.user.findUnique({where:{email},select:{id:true,name:true,email:true}});
    if(user){
      const token=randomBytes(32).toString("base64url"),tokenHash=createHash("sha256").update(token).digest("hex"),expiresAt=new Date(Date.now()+authPolicy.resetTokenLifetimeMs);
      await prisma.passwordReset.deleteMany({where:{email,expiresAt:{lt:new Date()}}});
      await prisma.passwordReset.deleteMany({where:{email}});
      await prisma.passwordReset.create({data:{email,tokenHash,expiresAt}});
      const base=publicOrigin(process.env);
      if(!base)return jsonError("Password reset is not configured yet. Please contact the salon.",503,"EMAIL_NOT_CONFIGURED");
      const link=`${base}/reset-password?token=${encodeURIComponent(token)}`;
      const transport=mailTransport.createTransport(process.env.EMAIL_SERVER);
      await transport.sendMail({from:process.env.EMAIL_FROM,to:user.email,subject:"Reset your BookWise password",text:`Hi ${user.name},\n\nUse this one-time link to choose a new password. It expires in 30 minutes.\n\n${link}\n\nIf you didn’t ask to reset your password, you can ignore this message.`,html:`<p>Hi ${user.name.replace(/[&<>"']/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]!))},</p><p>Use this one-time link to choose a new password. It expires in 30 minutes.</p><p><a href="${link}">Reset my password</a></p><p>If you didn’t ask to reset your password, you can ignore this message.</p>`});
    }
    return jsonOk(generic);
  }catch(error){return jsonError(safeMessage(error),500,"RESET_REQUEST_ERROR");}
}
