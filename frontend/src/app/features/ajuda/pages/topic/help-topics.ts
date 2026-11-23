export interface HelpTopic {
  slug: string;
  title: string;
  description: string;
  action: { label: string; path: string };
  sections: { id: string; title: string; paragraphs: string[]; steps?: string[] }[];
  questions: { question: string; answer: string }[];
}

export const HELP_TOPICS: HelpTopic[] = [
  {
    slug: 'pedidos-e-pagamento',
    title: 'Pedidos e pagamento',
    description: 'Acompanhe sua compra, confira as formas de pagamento e entenda o andamento do pedido.',
    action: { label: 'Consultar meus pedidos', path: '/pedidos' },
    sections: [
      {
        id: 'acompanhar', title: 'Como acompanhar uma compra',
        paragraphs: ['O histórico reúne os pedidos da conta em que você está conectado. Abra uma compra para conferir os jogos, os valores e o status.'],
        steps: ['Entre na conta usada na compra.', 'Acesse Meus pedidos e localize o número do pedido.', 'Expanda o pedido para consultar os itens e a última atualização.'],
      },
      {
        id: 'pagamento', title: 'Formas de pagamento',
        paragraphs: ['No checkout, confira as opções de cartão de crédito, Pix e boleto apresentadas para a compra. Revise os itens e o valor total antes de confirmar.', 'Acompanhe o resultado exibido ao finalizar. Se o pagamento ficar pendente ou em análise, consulte o histórico antes de tentar pagar novamente.'],
      },
      {
        id: 'status', title: 'Entenda o status do pedido',
        paragraphs: ['Pendente indica que a confirmação ainda está em andamento. Pago indica pagamento confirmado; enviado indica que o pedido avançou para entrega. Um pedido cancelado não seguirá para entrega.', 'Se a compra não aparecer, confira se você entrou com o mesmo e-mail usado no checkout. Tenha o número do pedido e o comprovante em mãos para esclarecer divergências.'],
      },
    ],
    questions: [
      { question: 'O pagamento ficou pendente. Devo comprar novamente?', answer: 'Confira primeiro o status em Meus pedidos e o lançamento no seu meio de pagamento para evitar uma compra duplicada.' },
      { question: 'Onde encontro os valores e os jogos comprados?', answer: 'Abra Meus pedidos e expanda a compra. Os detalhes mostram os itens, o total e as datas do pedido.' },
    ],
  },
  {
    slug: 'reembolso-e-cancelamentos',
    title: 'Reembolso e cancelamentos',
    description: 'Saiba quais informações conferir e reunir para tratar uma compra que precisa ser cancelada ou revisada.',
    action: { label: 'Localizar meu pedido', path: '/pedidos' },
    sections: [
      {
        id: 'conferir', title: 'Confira a compra antes de solicitar',
        paragraphs: ['Localize o pedido e confira o jogo, a data, o valor e o status atual. Cancelamento do pedido e devolução de um pagamento são etapas diferentes: acompanhe cada confirmação.'],
        steps: ['Abra Meus pedidos na conta usada na compra.', 'Anote o número do pedido e o motivo da solicitação.', 'Separe o comprovante e registre eventuais mensagens de erro.'],
      },
      {
        id: 'informacoes', title: 'Informações para análise',
        paragraphs: ['Informe se a chave já foi recebida, visualizada ou ativada e descreva o problema encontrado. Essas informações ajudam a analisar o caso.', 'Ao compartilhar comprovantes, oculte dados de cartão e outras informações sensíveis. Nunca envie sua senha nem códigos de acesso.'],
      },
      {
        id: 'acompanhar', title: 'Acompanhe a resolução',
        paragraphs: ['Consulte o histórico para verificar se o pedido foi marcado como cancelado. Essa indicação, sozinha, não confirma que o valor já voltou ao seu meio de pagamento.', 'A elegibilidade, os prazos e a forma de devolução precisam ser confirmados para a sua compra. Guarde os registros da solicitação e da resposta recebida.'],
      },
    ],
    questions: [
      { question: 'Abrir esta página cancela minha compra?', answer: 'Não. Esta página reúne orientações. Consultar o histórico também não altera o pedido nem inicia uma devolução.' },
      { question: 'Posso ter um reembolso garantido por esta página?', answer: 'Esta página não aprova solicitações. É necessário analisar a compra e confirmar as condições aplicáveis ao caso.' },
    ],
  },
  {
    slug: 'conta-e-cadastro',
    title: 'Conta e Cadastro',
    description: 'Crie seu acesso, atualize suas informações e mantenha sua conta protegida.',
    action: { label: 'Acessar meu perfil', path: '/perfil' },
    sections: [
      {
        id: 'cadastro', title: 'Crie sua conta',
        paragraphs: ['Acesse a página de cadastro e preencha os campos solicitados. Use um e-mail ao qual você tenha acesso e revise as informações antes de concluir.'],
        steps: ['Abra Criar conta no link abaixo.', 'Informe seus dados e escolha uma senha pessoal.', 'Conclua o cadastro e use o mesmo acesso nas próximas compras.'],
      },
      {
        id: 'perfil', title: 'Atualize seus dados',
        paragraphs: ['No perfil, você pode revisar seu nome, e-mail e foto. Salve as alterações e confira a mensagem de confirmação antes de sair da página.', 'Se alterar o e-mail, lembre-se de usar o endereço atualizado no próximo acesso. Seu histórico está vinculado à sua conta.'],
      },
      {
        id: 'acesso', title: 'Problemas para entrar',
        paragraphs: ['Confira o e-mail digitado, espaços extras e se a tecla Caps Lock está ativada. Use os dados da conta que realizou a compra.', 'Mantenha sua senha em sigilo e evite reutilizá-la em outros serviços. Ao usar um computador compartilhado, encerre a sessão quando terminar.'],
      },
    ],
    questions: [
      { question: 'Preciso entrar para consultar meus pedidos?', answer: 'Sim. O histórico e o perfil exigem acesso à conta. Se você não estiver conectado, será direcionado à página de login.' },
      { question: 'Não encontrei minhas compras. O que conferir?', answer: 'Verifique o e-mail da conta atual e compare com o usado na compra. Uma conta diferente terá outro histórico.' },
    ],
  },
  {
    slug: 'regiao-e-idioma',
    title: 'Região/idioma dos jogos',
    description: 'Confira a compatibilidade do jogo com sua região, sua plataforma e o idioma que deseja usar.',
    action: { label: 'Explorar jogos', path: '/categorias' },
    sections: [
      {
        id: 'regiao', title: 'Confira a região antes de comprar',
        paragraphs: ['Restrições de ativação podem variar conforme o produto e a plataforma. Confira a descrição do jogo e as informações do distribuidor para o país da sua conta.', 'Se a região não estiver informada, confirme a compatibilidade antes de concluir a compra. A ausência dessa informação não significa que o jogo seja global.'],
      },
      {
        id: 'idioma', title: 'Áudio, legendas e interface',
        paragraphs: ['Um jogo pode oferecer legendas em português sem ter dublagem. Confira separadamente os idiomas de áudio, legendas e interface da edição desejada.', 'Consulte as informações oficiais da edição e da plataforma. Não presuma que versões para computador e console tenham os mesmos idiomas.'],
      },
      {
        id: 'ativacao', title: 'Antes de ativar uma chave',
        paragraphs: ['Use a plataforma indicada para o produto e confira a conta em que está conectado.'],
        steps: ['Verifique a edição, a plataforma e o país da conta.', 'Confira as instruções de resgate fornecidas com a compra.', 'Se aparecer um erro, registre a mensagem e confira os dados antes de tentar novamente.'],
      },
    ],
    questions: [
      { question: 'Se a página está em português, o jogo também está?', answer: 'O idioma da loja não determina os idiomas do jogo. Confira a disponibilidade na edição e na plataforma escolhidas.' },
      { question: 'Uma chave para computador funciona em console?', answer: 'Confira a plataforma indicada no produto. Não presuma compatibilidade entre plataformas diferentes.' },
    ],
  },
];
