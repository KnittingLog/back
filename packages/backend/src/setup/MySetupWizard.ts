import cp from "node:child_process";
import { MyGlobal } from "../MyGlobal";

export namespace MySetupWizard {
  export async function schema(): Promise<void> {
    if (MyGlobal.testing === false)
      throw new Error(
        "Error on SetupWizard.schema(): unable to create database schema in non-test mode.",
      );
    // DB를 비우고 prisma/migrations의 마이그레이션을 처음부터 차례로 적용합니다 (설계 제약 포함).
    cp.execSync("pnpm exec prisma migrate reset --force", { stdio: "inherit" });

    await MyGlobal.prisma.$executeRawUnsafe(
      `GRANT SELECT ON ALL TABLES IN SCHEMA ${MyGlobal.env.POSTGRES_SCHEMA} TO ${MyGlobal.env.POSTGRES_USERNAME_READONLY}`,
    );
  }

  export async function seed(): Promise<void> {}
}
