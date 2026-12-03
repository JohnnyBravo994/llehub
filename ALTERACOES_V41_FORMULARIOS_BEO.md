# v41 — Formulários específicos do dossier

Base: v40 (correção de build). Cada uma das nove secções editáveis tem campos próprios, tanto na criação como na edição. A anotação rápida continua a permitir escolher a secção, mantendo os valores existentes. Os campos adicionais são opcionais, armazenados em `extra` dentro do JSON das revisões existentes; não é necessária migração SQL. Os dados já existentes são preservados e campos antigos preenchidos continuam acessíveis. Os novos campos surgem nos cartões, pesquisa, histórico e PDF. O Histórico continua não editável.

Validação local: TypeScript estrito dos tipos e definição dos formulários, transpile dos quatro ficheiros TS/TSX, auditoria runtime (36 ficheiros), teste dos nove esquemas, validação dos dados, preservação de registos antigos e bloqueio de escrita no Histórico. Build Next.js completo não executado: dependências npm não disponíveis no ambiente local. Não foi realizado teste em produção.
