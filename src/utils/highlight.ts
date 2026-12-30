import hljs from "highlight.js/lib/core";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import python from "highlight.js/lib/languages/python";
import java from "highlight.js/lib/languages/java";
import cpp from "highlight.js/lib/languages/cpp";
import css from "highlight.js/lib/languages/css";
import xml from "highlight.js/lib/languages/xml";
import json from "highlight.js/lib/languages/json";
import markdown from "highlight.js/lib/languages/markdown";
import sql from "highlight.js/lib/languages/sql";
import bash from "highlight.js/lib/languages/bash";
import yaml from "highlight.js/lib/languages/yaml";
import ini from "highlight.js/lib/languages/ini";
import "highlight.js/styles/github.css";

for (const [name, language] of Object.entries({javascript, typescript, python, java, cpp, css, xml, json, markdown, sql, bash, yaml, ini})) {
  hljs.registerLanguage(name, language);
}
hljs.registerAliases(["vue", "svg"], {languageName: "xml"});
hljs.registerAliases(["c", "h"], {languageName: "cpp"});

export function highlight(text: string, language: string) {
  if (!hljs.getLanguage(language)) return "";
  return hljs.highlight(text, {language, ignoreIllegals: true}).value;
}
