import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, Barcode, Beer, Bell, Car, Pizza, Scissors, Shirt, ShoppingBasket, Smartphone, Wheat } from 'lucide-react';
import { Hero } from '@/components/marketing/hero';
import { CountUp, Pricing, Reveal, Spotlight } from '@/components/marketing/sections';
import { buttonVariants } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Smart Transaction — Seu estoque no controle, em tempo real',
  alternates: { canonical: '/' },
};

const FAQ = [
  ['Meus dados ficam seguros?', 'Cada empresa só enxerga os próprios dados: a separação é feita no banco de dados, não só na tela. As conexões são criptografadas e há backup diário. Quem entra como operador nem vê o custo dos produtos.'],
  ['Posso cancelar quando quiser?', 'Pode, pelo próprio app, sem ligar para ninguém. Seus dados não são apagados: a conta vira modo leitura e você ainda vê e exporta tudo.'],
  ['Funciona no celular?', 'É feito para o celular. Dá para instalar na tela inicial como um app, sem passar por loja, e registrar uma saída em menos de 10 segundos.'],
  ['Preciso de cartão para testar?', 'Não. São 14 dias com tudo liberado e nenhum cartão. Se não gostar, é só parar de usar.'],
  ['Já tenho uma planilha. Dá para trazer?', 'Dá. Baixe o modelo, cole seus produtos e importe. Mostramos o que tem erro antes de entrar qualquer coisa.'],
];

const SEGMENTS = [
  [ShoppingBasket, 'Mercearia'], [Wheat, 'Padaria'], [Pizza, 'Pizzaria'], [Beer, 'Adega'], [Car, 'Autopeças'], [Scissors, 'Barbearia'], [Shirt, 'Loja de roupas'],
] as const;

export default function Landing() {
  return (
    <>
      <Hero />
      <main id="conteudo">
        <section className="mx-auto max-w-6xl px-5 py-20" aria-labelledby="dor">
          <Reveal><h2 id="dor" className="max-w-2xl text-3xl md:text-4xl">O estoque no caderno custa mais do que parece.</h2></Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[['Faltou produto na hora da venda', 'O cliente pede, a prateleira está vazia e ele compra no vizinho.'], ['Comprou demais e o dinheiro ficou parado', 'Caixa de bebida que não gira é capital que você não usa.'], ['Sumiu mercadoria e ninguém sabe como', 'Sem registro de quem mexeu, perda vira mistério.']].map(([t, d], i) => (
              <Reveal key={t} delay={i * 0.07}><Spotlight className="h-full"><AlertTriangle className="mb-3 h-6 w-6 text-loss" strokeWidth={1.75} aria-hidden /><h3 className="text-lg">{t}</h3><p className="mt-2 text-muted">{d}</p></Spotlight></Reveal>
            ))}
          </div>
        </section>

        <section className="bg-surface-2/50 py-20" aria-labelledby="como">
          <div className="mx-auto max-w-6xl px-5">
            <Reveal><h2 id="como" className="text-3xl md:text-4xl">Como funciona</h2></Reveal>
            <ol className="mt-10 grid gap-4 md:grid-cols-3">
              {[['Cadastre ou importe', 'Digite os produtos ou traga sua planilha. Em minutos o catálogo está de pé.'], ['Registre em segundos', 'Entrou mercadoria? Vendeu? Perdeu? Toque no +, escolha o produto, a quantidade e confirme.'], ['Veja o que repor', 'O sistema mostra o que está acabando e já monta a lista de compras para o WhatsApp.']].map(([t, d], i) => (
                <Reveal key={t} delay={i * 0.08}><li className="rounded-card border border-border bg-surface p-6"><span className="num font-display text-5xl font-bold text-signature">{i + 1}</span><h3 className="mt-3 text-xl">{t}</h3><p className="mt-2 text-muted">{d}</p></li></Reveal>
              ))}
            </ol>
            <div className="mt-12 grid grid-cols-3 gap-4 text-center">
              {[[10, ' s', 'para registrar uma movimentação'], [14, ' dias', 'de teste, sem cartão'], [5, ' min', 'até o primeiro produto no ar']].map(([n, s, l]) => (
                <Reveal key={String(l)}><p className="font-display text-4xl font-bold md:text-5xl"><CountUp to={n as number} suffix={s as string} /></p><p className="mt-1 text-sm text-muted">{l}</p></Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20" aria-labelledby="recursos">
          <Reveal><h2 id="recursos" className="max-w-2xl text-3xl md:text-4xl">Feito para quem está de pé, com o celular na mão.</h2></Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[[Smartphone, 'Instala como app', 'Ícone na tela inicial, sem loja. Funciona no Android e no iPhone.'], [Barcode, 'Leitura de código de barras', 'Aponte a câmera e o produto aparece. Sem digitar nome.'], [Bell, 'Alerta de reposição', 'Badge no menu e resumo por e-mail toda manhã, só quando há o que repor.']].map(([Icon, t, d], i) => {
              const I = Icon as typeof Smartphone;
              return <Reveal key={t as string} delay={i * 0.07}><Spotlight className="h-full"><I className="mb-3 h-6 w-6 text-link" strokeWidth={1.75} aria-hidden /><h3 className="text-lg">{t as string}</h3><p className="mt-2 text-muted">{d as string}</p></Spotlight></Reveal>;
            })}
          </div>
        </section>

        <section className="bg-surface-2/50 py-16" aria-labelledby="para-quem">
          <div className="mx-auto max-w-6xl px-5 text-center">
            <Reveal><h2 id="para-quem" className="text-3xl">Para quem é</h2></Reveal>
            <ul className="mt-8 flex flex-wrap justify-center gap-3">
              {SEGMENTS.map(([Icon, label]) => <li key={label} className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 font-medium"><Icon className="h-4 w-4 text-link" strokeWidth={1.75} aria-hidden />{label}</li>)}
            </ul>
          </div>
        </section>

        <section id="planos" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-20" aria-labelledby="planos-t">
          <Reveal><h2 id="planos-t" className="mb-8 text-center text-3xl md:text-4xl">Planos simples</h2></Reveal>
          <Pricing />
        </section>

        <section id="duvidas" className="mx-auto max-w-3xl scroll-mt-8 px-5 pb-20" aria-labelledby="faq">
          <Reveal><h2 id="faq" className="mb-6 text-3xl">Dúvidas</h2></Reveal>
          <div className="divide-y divide-border rounded-card border border-border bg-surface">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group px-5 py-1"><summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 font-medium">{q}<span aria-hidden className="text-xl text-muted transition-transform group-open:rotate-45">+</span></summary><p className="pb-4 text-muted">{a}</p></details>
            ))}
          </div>
        </section>

        <section className="bg-brand-900 px-5 py-20 text-center text-white">
          <Reveal>
            <h2 className="mx-auto max-w-xl text-3xl text-white md:text-4xl">Pare de adivinhar o que tem na prateleira.</h2>
            <Link href="/cadastro" className={cn(buttonVariants({ variant: 'gradient', size: 'lg' }), 'mt-8 px-8 text-base')}>Testar 14 dias grátis</Link>
            <p className="mt-3 text-sm text-white/55">Sem cartão. Pronto em 5 minutos.</p>
          </Reveal>
        </section>
      </main>
      <footer className="border-t border-border px-5 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-sm text-muted">
          <Logo /><nav aria-label="Rodapé" className="flex gap-4"><Link href="/termos" className="hover:text-text">Termos de uso</Link><Link href="/privacidade" className="hover:text-text">Privacidade</Link><Link href="/login" className="hover:text-text">Entrar</Link></nav>
        </div>
      </footer>
    </>
  );
}
