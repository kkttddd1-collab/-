import { auth } from "@/auth";
import { prisma } from "@/server/db";
import { jsonError, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { crossSite } from "@/server/origin";
import { z } from "zod";

export const dynamic = "force-dynamic";
const input = z.object({ amount: z.number().int().positive().max(100000000), householdId:z.string().max(100) });

async function handle(req:Request) {
  if(req.method==="POST" && crossSite(req)) return jsonError(403,"Запрещено");
  const userId=(await auth())?.user?.id;
  if(!userId) return jsonError(401,"Войдите в аккаунт");
  const data=req.method==="POST"?input.safeParse(await readJson(req)):null;
  if(data && !data.success) return jsonError(400,"Проверьте сумму");
  if(data && !(await rateLimit("expense:"+userId,30,600))) return jsonError(429,"Попробуйте позже");
  return prisma.$transaction(async tx=>{
    const member=await tx.householdMember.findUnique({where:{userId},select:{householdId:true,household:{select:{plusUntil:true}}}});
    if(!member || (data?.success && data.data.householdId!==member.householdId)) return jsonError(403,"Проверьте состав семьи");
    const until=member.household.plusUntil;
    if(!until || until<=new Date()) return jsonError(403,"Нужен семейный Плюс");
    const householdId=member.householdId;
    if(data?.success) await tx.familyExpense.create({data:{householdId,amount:data.data.amount}});
    const rows=await tx.familyExpense.findMany({where:{householdId},orderBy:{createdAt:"desc"},take:50});
    return Response.json({householdId,rows},{headers:{"Cache-Control":"private, no-store"}});
  });
}
export {handle as GET,handle as POST};
