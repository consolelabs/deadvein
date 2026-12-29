import { type ReactNode, useState } from "react"
import { repo } from "../site.config"
import { Code, D, K, S } from "../ui/code"
import { Stamp } from "../ui/ink"
import { Tabs, TabsList, TabsPanel, TabsTab } from "../ui/tabs"
import { Part } from "./Part"

type Try = { id: string; hint: string; line?: ReactNode; needs?: string }

const tries: Try[] = [
  { id: "as written", hint: "this function picks what gets cut. it builds." },
  {
    id: "read a file",
    hint: "one more line, and it wants to read your disk.",
    line: (
      <>
        <K>let</K> _ <D>=</D> deadvein.disk.text<D>(</D>
        <S>"/etc/hosts"</S>
        <D>)</D>
      </>
    ),
    needs: "std.sys.Fs",
  },
  {
    id: "run curl",
    hint: "or it wants to send something out.",
    line: (
      <>
        <K>let</K> _ <D>=</D> deadvein.tool.run<D>([</D>
        <S>"/usr/bin/curl"</S>
        <D>,</D> <S>"https://example.com"</S>
        <D>])</D>
      </>
    ),
    needs: "std.sys.Process",
  },
]

function Decide({ line, on }: { line?: ReactNode; on: string }) {
  return (
    <Code className="mt-5">
      <K>pub fn</K> <b>decide</b>
      <D>(</D>rules<D>,</D> blocks<D>,</D> c<D>,</D> profile<D>,</D> now<D>)</D> <D>-&gt;</D> Doom <D>{"{"}</D>
      {"\n"}
      {line && (
        <span key={on} className="print block">
          {"    "}
          <Stamp small press>
            <span className="[&_span]:text-inherit">{line}</span>
          </Stamp>
        </span>
      )}
      {"    "}
      <K>let</K> found <D>=</D> deadvein.rules.judge<D>(</D>rules<D>,</D> c<D>,</D> profile<D>,</D> now<D>)</D>
      {"\n    "}
      <K>if</K> found <K>is</K> .Some<D>(</D>k<D>)</D> <D>{"{"}</D> <K>return</K> <D>…</D> <D>{"}"}</D>
      {"\n    "}
      <K>if</K> deadvein.lists.hit<D>(</D>blocks<D>,</D> c.name<D>,</D> c.addr<D>)</D> <K>is</K> .Some<D>(</D>k<D>)</D> <D>{"{"}</D> <K>return</K> <D>…</D> <D>{"}"}</D>
      {"\n    "}Doom <D>{"{"}</D> fate<D>:</D> .Free<D>,</D> id<D>:</D> 0 <D>{"}"}</D>
      {"\n"}
      <D>{"}"}</D>
    </Code>
  )
}

export function Proof() {
  const [at, setAt] = useState(tries[0].id)
  return (
    <Part
      id="source"
      title="it can't do more than it says"
      text={
        <>
          <p>in blood, a function that touches your disk, runs a program or uses the network has to say so. if it doesn't, the compiler refuses to build it.</p>
          <p>
            <a className="go" href={repo}>
              read every line ↗
            </a>
          </p>
        </>
      }
    >
      <Tabs value={at} onValueChange={(v) => setAt(String(v))}>
        <TabsList aria-label="Ways to change the function">
          {tries.map((t) => (
            <TabsTab key={t.id} value={t.id}>
              {t.id}
            </TabsTab>
          ))}
        </TabsList>
        {tries.map((t) => (
          <TabsPanel key={t.id} value={t.id}>
            <p className="hush mt-5">{t.hint}</p>
            <Decide line={t.line} on={t.id} />
            <div className="mt-6 min-h-[112px] font-term text-code max-sm:min-h-[196px]">
              <p className="text-soft">$ ./build.sh</p>
              {t.needs ? (
                <div className="print [--i:14]">
                  <p>
                    rejected: this call needs <span className="text-hot">{t.needs}</span>, which the enclosing definition does not hold
                  </p>
                  <p className="text-hot">error: 1 definition(s) refused</p>
                </div>
              ) : (
                <p>one file, 2.4 MB</p>
              )}
            </div>
          </TabsPanel>
        ))}
      </Tabs>
      <p className="hush mt-4">from src/book.blood and the compiler's answer, both shortened.</p>
    </Part>
  )
}
