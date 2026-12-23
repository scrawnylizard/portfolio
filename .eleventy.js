const pluginRss = require("@11ty/eleventy-plugin-rss");
const { bundle } = require("lightningcss");
const esbuild = require("esbuild");
const path = require("path");
const fs = require("fs");
const chordpro = require("./_lib/chordpro.js");

module.exports = function(eleventyConfig) {
  eleventyConfig.addPlugin(pluginRss);

  eleventyConfig.ignores.add("bootstrap-examples");
  eleventyConfig.ignores.add("_sass");
  eleventyConfig.ignores.add("CLAUDE.md");
  eleventyConfig.ignores.add("README.md");
  eleventyConfig.ignores.add("_lib");

  // Lightning CSS: process .css entry files only (not partials or @ files)
  eleventyConfig.addTemplateFormats("css");
  eleventyConfig.addExtension("css", {
    outputFileExtension: "css",
    compile: async function(inputContent, inputPath) {
      // Only process entry points directly under assets/css/ (not partials or subdirs)
      if (!inputPath.includes("/assets/css/")) return;
      const filename = path.basename(inputPath);
      if (filename.startsWith("_") || filename.startsWith("@")) return;
      // Skip files that are inside any _ subdirectory
      const rel = path.relative(process.cwd(), inputPath);
      const parts = rel.split(path.sep);
      if (parts.slice(0, -1).some((p) => p.startsWith("_"))) return;
      return async () => {
        const result = bundle({
          filename: inputPath,
          minify: false,
          sourceMap: false,
          drafts: { customMedia: true },
        });
        return result.code.toString();
      };
    },
  });

  // Esbuild: bundle JS entry points (not module files in _ subdirs)
  eleventyConfig.addTemplateFormats("js");
  eleventyConfig.addExtension("js", {
    outputFileExtension: "js",
    compile: async function(inputContent, inputPath) {
      // Only process files inside assets/js/
      if (!inputPath.includes("/assets/js/")) return;
      const parts = path.relative(process.cwd(), inputPath).split(path.sep);
      // Skip files inside directories that start with _
      if (parts.some((p) => p.startsWith("_"))) return;
      return async () => {
        const result = await esbuild.build({
          entryPoints: [inputPath],
          bundle: true,
          write: false,
          format: "esm",
          minify: false,
        });
        return result.outputFiles[0].text;
      };
    },
  });

  // Chord charts: ChordPro files in music/songs/ become /music/<file-name>/
  // pages. Title, artist, key, capo etc. come from the file's {directives};
  // YAML front matter, if a file has any, takes precedence.
  eleventyConfig.addTemplateFormats(["cho", "chopro", "chordpro"]);
  for (const ext of ["cho", "chopro", "chordpro"]) {
    eleventyConfig.addExtension(ext, {
      outputFileExtension: "html",
      compileOptions: { permalink: "raw" },
      getData: async (inputPath) => {
        const text = await fs.promises.readFile(inputPath, "utf8");
        const meta = chordpro.readMeta(text);
        const slug = path.basename(inputPath, path.extname(inputPath));
        return {
          ...meta,
          title: meta.title || slug.replace(/[-_]+/g, " "),
          permalink: `/music/${slug}/`,
        };
      },
      compile: (inputContent) => () => chordpro.render(inputContent),
    });
  }

  eleventyConfig.addCollection("songs", (api) =>
    api
      .getFilteredByGlob("music/songs/**/*.{cho,chopro,chordpro}")
      .sort((a, b) =>
        String(a.data.title).localeCompare(String(b.data.title), "en", { sensitivity: "base" })
      )
  );

  // Static assets
  eleventyConfig.addPassthroughCopy("assets/img");
  eleventyConfig.addPassthroughCopy("assets/fonts");
  eleventyConfig.addPassthroughCopy("assets/docs");
  eleventyConfig.addPassthroughCopy("CNAME");
  eleventyConfig.addPassthroughCopy("favicon.ico");

  eleventyConfig.addCollection("posts", (api) =>
    api.getFilteredByGlob("_posts/**/*.md").sort((a, b) => b.date - a.date)
  );

  eleventyConfig.addFilter("postDate", (d) =>
    new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric" }).format(d)
  );
  eleventyConfig.addFilter("isoDate", (d) =>
    d instanceof Date ? d.toISOString() : d
  );

  return {
    dir: {
      input: ".",
      output: "_site",
      layouts: "_layouts",
      includes: "_includes",
      data: "_data",
    },
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
};
