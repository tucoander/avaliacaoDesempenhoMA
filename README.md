# Avaliação de Desempenho (Next.js + Supabase + Vercel)

Aplicação web moderna para gerenciamento dinâmico de avaliações de desempenho, construída com Next.js (React), TypeScript, Tailwind CSS, Supabase (PostgreSQL) e pronta para deploy na Vercel.

---

## 1. Principais Funcionalidades

- **Formulário de Avaliação Dinâmico:** Etapas organizadas por seções com barra de progresso, validações e persistência em banco relacional.
- **Gerenciador de Modelos, Versões e Perguntas (`/admin/perguntas`):**
  - **Versionamento de Avaliações e Integridade Histórica:** Ao excluir uma pergunta que já possui respostas registradas em avaliações anteriores, o sistema impede que o histórico seja quebrado e oferece a criação de uma nova versão ou novo tipo de avaliação com nome amigável (sem exigir UUIDs).
  - Gestão de múltiplos tipos de avaliação (ex: "Avaliação Padrão", "Avaliação de Líderes", "Avaliação 2026.2").
  - Duplicação e clonagem rápida de modelos como novas versões.
  - Cadastro de seções personalizadas por modelo.
  - Cadastro de perguntas com 3 tipos de escala:
    - **Sim ou Não (`boolean`)** com rótulos customizáveis (ex: "Sim", "Não").
    - **Escala 1 a 3 (`rate_3`)** com o usuário definindo o texto de cada nota (ex: 1="Abaixo", 2="Atende", 3="Supera").
    - **Escala 1 a 5 (`rate_5`)** com o usuário escolhendo cada valor (ex: 1="Péssimo", 5="Ótimo").
- **Histórico e Detalhes de Avaliações (`/admin/avaliacoes` e `/admin/avaliacoes/[id]`):** Visualização tabular com filtro por modelo, exibição detalhada com respostas originais de cada versão e exportação para Excel (.xlsx).
- **Hospedagem Serverless na Vercel:** Alta disponibilidade, build contínuo e sem necessidade de manter servidor Python local.

---

## 2. Como Configurar o Supabase

1. Acesse o seu painel do [Supabase](https://supabase.com/) e crie um projeto.
2. No menu lateral, acesse **SQL Editor**.
3. Se for uma nova instalação: abra o arquivo `supabase/schema.sql`, copie o conteúdo e execute no SQL Editor.
4. Se você já possui tabelas criadas no Supabase e deseja atualizar para suportar o Versionamento de Modelos: execute o script `supabase/migration_versoes.sql` no SQL Editor.
5. **Para limpar o banco antes da entrega final (Reset):** execute o arquivo `supabase/reset_database.sql` no SQL Editor. Ele removerá todas as avaliações e dados de teste, restaurando apenas o modelo padrão limpo.
6. No Supabase, vá em **Project Settings > API** e copie:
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
