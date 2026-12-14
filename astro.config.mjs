import { defineConfig } from "astro/config";

const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? "").split("/");
const userSite = repo?.toLowerCase() === `${owner}.github.io`.toLowerCase();

export default defineConfig({
  site: owner ? `https://${owner}.github.io` : undefined,
  base: repo && !userSite ? `/${repo}` : "/",
  build: { inlineStylesheets: "auto" },
  devToolbar: { enabled: false },
});
