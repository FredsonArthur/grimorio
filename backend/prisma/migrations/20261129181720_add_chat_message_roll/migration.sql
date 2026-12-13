-- CreateEnum
CREATE TYPE "MessageType" AS ENUM ('TEXT', 'ROLL');

-- AlterTable
ALTER TABLE "chat_messages" ADD COLUMN     "roll_data" JSONB,
ADD COLUMN     "type" "MessageType" NOT NULL DEFAULT 'TEXT';
