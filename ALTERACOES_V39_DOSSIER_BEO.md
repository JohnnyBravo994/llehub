# V39 — Dossier do Evento / BEO

Base: v38 Estado Corrigido. Mantém as alterações anteriores à Agenda, incluindo o scroll dos meses e os estados.

## Utilização
- Na Agenda (incluindo vistas móveis) e nas Leads, BEO abre o dossier. + Nota abre diretamente a anotação rápida.
- Visão geral e dez separadores: Contactos, Timeline, Equipa artística, Produção técnica, Música e playlists, Pedidos especiais, Pendentes, Documentos, Diário e Histórico.
- Os dados do formulário normal são consultados de origem quando se abre ou atualiza o dossier. Não são copiados para os registos adicionais. A data/horário surgem na Timeline, cliente/contacto/local em Contactos, serviços e artistas na Equipa, materiais e packs na Produção técnica, notas existentes no Diário e dados comerciais na visão geral interna.
- A Timeline detalhada, as playlists, os pedidos específicos, tarefas e documentos complementares são registados no dossier. Documentos são links HTTP/HTTPS; não há armazenamento de anexos nesta versão. As notas antigas permanecem texto livre, não são automaticamente classificadas.
- Cada registo adicional tem autor, data, revisão e possibilidade de destacar na visão geral. A eliminação mantém o histórico. As revisões concorrentes do mesmo registo não se sobrepõem silenciosamente. A confirmação de uma Lead mantém as anotações associadas através da ligação existente Lead/Agenda.
- Exportação pelo diálogo do navegador (Imprimir / Guardar PDF). Por defeito exclui o Diário, as notas antigas e os valores comerciais; rever o restante conteúdo antes de partilhar, pois outros separadores podem conter informações internas.

## Acessos e implementação
- Acesso ao dossier: João, Tânia, Soraya e Inês. A Larissa mantém as restrições de acesso aos dados internos. Não foram alteradas as permissões das funcionalidades normais da Agenda e Leads.
- Após publicar a versão, terminar sessão e entrar novamente para emitir o cookie de sessão necessário ao BEO. A autenticação do dossier valida a sessão no servidor. A assinatura usa LLE_SESSION_SECRET, se configurado, ou TURSO_AUTH_TOKEN (já existente). Recomenda-se um segredo próprio e estável.
- A tabela `event_dossier_revisions` e respetivo índice são criados automaticamente no primeiro acesso. Não é necessário preencher eventos antigos nem executar uma migração manual. Fazer backup da base de dados antes de publicar, como em qualquer atualização.
- Mantém-se o modelo de permissões e autenticação das restantes ações preexistentes; esta versão não é uma auditoria integral de segurança da aplicação.

## Validação local
- 35 ficheiros TypeScript/TSX analisados sem erros de sintaxe; auditoria de ordem de inicialização aprovada.
- Teste de ações do dossier em SQLite em memória com cliente libSQL, sessão e resumo de materiais simulados: leitura de formulário, atualização de horário/notas, artistas, materiais, continuidade Lead→Agenda, revisões concorrentes, remoção, histórico e acesso sem sessão. Aprovado.
- Não foi executado um build Next.js completo (dependências do projeto não instaladas no ambiente), nem testes com a base Turso real, browser em produção ou permissões de todos os utilizadores em produção.
