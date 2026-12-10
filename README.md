# Avaliação de Desempenho (Next.js + Supabase + Vercel)

Aplicação web moderna para gerenciamento dinâmico de avaliações de desempenho, construída com Next.js (React), TypeScript, Tailwind CSS, Supabase (PostgreSQL) e pronta para deploy na Vercel.

---

## 1. Principais Funcionalidades

- **Formulário de Avaliação Dinâmico:** Etapas organizadas por seções com barra de progresso, validações e persistência em banco relacional.
- **Gerenciador de Perguntas e Seções (`/admin/perguntas`):**
  - Cadastro de seções personalizadas.
  - Cadastro de perguntas com 3 tipos de escala:
    - **Sim ou Não (`boolean`)** com rótulos customizáveis (ex: "Sim", "Não").
    - **Escala 1 a 3 (`rate_3`)** com o usuário definindo o texto de cada nota (ex: 1="Abaixo", 2="Atende", 3="Supera").
    - **Escala 1 a 5 (`rate_5`)** com o usuário escolhendo cada valor (ex: 1="Péssimo", 5="Ótimo").
- **Histórico de Avaliações (`/admin/avaliacoes`):** Visualização tabular das avaliações realizadas.
- **Hospedagem Serverless na Vercel:** Alta disponibilidade, build contínuo e sem necessidade de manter servidor Python local.

---

## 2. Como Configurar o Supabase

1. Acesse o seu painel do [Supabase](https://supabase.com/) e crie um projeto.
2. No menu lateral, acesse **SQL Editor**.
3. Abra o arquivo `supabase/schema.sql` deste projeto, copie o conteúdo e cole no SQL Editor do Supabase.
4. Clique em **Run** para criar as tabelas (`secoes`, `perguntas`, `avaliacoes`, `respostas`) e as políticas de segurança.
5. No Supabase, vá em **Project Settings > API** e copie:
   - **Project URL**
   - **anon public key**

---

## 3. Configurando as Variáveis de Ambiente

Crie um arquivo chamado `.env.local` na raiz do projeto (use como base o `env.example`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://SEU_PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=SUA_CHAVE_ANON_PUBLICA
```

---

## 4. Como Rodar Localmente

Se você se deparou com o erro `ERR_STREAM_PREMATURE_CLOSE`, execute os passos de limpeza e inicialização abaixo no seu terminal (PowerShell / Command Prompt):

```bash
# 1. Instalar dependências (caso não tenha instalado)
npm install

# 2. Iniciar o servidor de desenvolvimento
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) no navegador:
- `/` - Tela principal de avaliação.
- `/admin/perguntas` - Cadastro de seções e perguntas dinâmicas.
- `/admin/avaliacoes` - Histórico de avaliações.

---

## 5. Como Fazer Deploy na Vercel

1. Suba o código para o seu repositório no GitHub.
2. Acesse a [Vercel](https://vercel.com/) e clique em **Add New > Project**.
3. Importe o repositório `avaliacaoDesempenho`.
4. Em **Environment Variables**, adicione as duas variáveis:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
5. Clique em **Deploy**. A Vercel construirá o projeto e fornecerá um link público seguro com HTTPS.
