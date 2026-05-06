import { PrismaClient } from "@/app/generated/prisma/client";

//避免因为热重载(Hot Reload)导致产生无数个数据库连接把MySql挤爆
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = prisma;
}