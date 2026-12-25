/*
 * Conteúdo do portfólio. O script.js lê estes globais e monta as seções.
 *
 * Nome, cargo, resumo e contatos também estão escritos direto no index.html
 * (para o site funcionar sem JavaScript e para buscadores). Ao mudar esses
 * campos aqui, atualize o index.html também.
 */

const profile = {
  name: "Julio Cesar",
  role: "Desenvolvedor Full Stack (Node.js), criador do FixFlow",
  summary:
    "Desenvolvo aplicações web de ponta a ponta com Node.js e JavaScript. Hoje mantenho o FixFlow, um SaaS de gestão para pequenas empresas em produção.",
  availability: {
    title: "Aberto a vagas (CLT/PJ) e freelas.",
    text: "Projeto atual: FixFlow, SaaS em produção."
  },
  about: [
    "Desenvolvedor em constante evolução, direcionando minha carreira para Back-end e Cibersegurança. Meu objetivo é me especializar na construção da lógica por trás das aplicações, desenvolvendo APIs, gerenciando bancos de dados, projetando arquiteturas escaláveis e aplicando boas práticas de segurança. Embora possua sólidos conhecimentos em HTML, CSS e JavaScript para desenvolvimento de interfaces, meu maior interesse está na engenharia de software e na proteção de sistemas, buscando criar soluções confiáveis, eficientes e seguras.",
    "Hoje meu principal projeto é o FixFlow, um SaaS de gestão para pequenas empresas que criei sozinho e mantenho em produção. Cuido do produto, do banco de dados e do deploy; o código é desenvolvido com o Claude Code."
  ],
  // Indicadores do "Sobre". Só números confirmados.
  stats: [
    { value: "1", label: "SaaS em produção" },
    { value: "3", label: "projetos com pagamento integrado (Mercado Pago)" }
  ],
  photo: {
    src: "assets/images/julio-cesar-retrato-800.webp",
    srcset: "assets/images/julio-cesar-retrato-480.webp 480w, assets/images/julio-cesar-retrato-800.webp 800w",
    width: 800,
    height: 1000
  },
  // Deixe vazio para esconder o botão de currículo.
  resume: "",
  social: {
    github: "https://github.com/JulioCesarViana20",
    linkedin: "https://www.linkedin.com/in/julio-cesar-582632360/",
    instagram: "https://www.instagram.com/julio_3zar/",
    email: "juliotech520@gmail.com",
    whatsapp:
      "https://wa.me/5562998579540?text=Ol%C3%A1%2C%20gostaria%20de%20mais%20informa%C3%A7%C3%B5es%20sobre%20seu%20trabalho!"
  }
};

const skillGroups = [
  {
    title: "Uso no dia a dia",
    items: ["JavaScript", "Node.js", "HTML", "CSS", "Git/GitHub", "Claude Code"]
  },
  {
    title: "Já usei",
    items: ["Express", "Vite", "Mercado Pago", "Resend", "Groq", "API do Claude", "Render", "PostgreSQL", "Python", "MySQL"]
  },
  {
    title: "Estudando",
    items: ["Cibersegurança"]
  }
];

/*
 * Campos de cada projeto:
 *   featured    true = card grande em destaque (use em um projeto só)
 *   status      selo exibido no card (ex.: "Em produção"); vazio = sem selo
 *   year, role  linha de metadados; vazios são omitidos
 *   highlights  lista de pontos principais
 *   image       { src, width, height, alt?, caption? } ou null para card sem imagem
 *   github      vazio = o botão de GitHub some
 *   privateCode true = mostra "Código privado" no lugar do GitHub
 *   demo        link da demo; demoNote = aviso curto abaixo dos botões
 */
const projects = [
  {
    title: "FixFlow",
    featured: true,
    status: "Em produção",
    year: "2026",
    role: "Criador: produto, banco de dados e deploy. Código desenvolvido com Claude Code.",
    description:
      "Plataforma de gestão para pequenas empresas, com um módulo de finanças pessoais.",
    highlights: [
      "Demandas, clientes, vendas, compras, estoque e financeiro",
      "Relatórios e equipe com permissões",
      "Módulo de finanças pessoais",
      "Cadastro por voz (Groq + API do Claude)",
      "Assinaturas pelo Mercado Pago e e-mails pelo Resend",
      "Interface em português, inglês e espanhol"
    ],
    technologies: ["JavaScript", "Vite", "Node.js", "Mercado Pago", "Resend", "Groq", "API do Claude", "Render"],
    image: {
      src: "assets/images/fixflow-painel.webp",
      width: 884,
      height: 609,
      alt: "Painel do FixFlow: faturamento, lucro líquido, vendas, contas a receber, gráfico dos últimos 30 dias e alertas de estoque e demandas",
      caption: "Painel do FixFlow com dados fictícios."
    },
    github: "",
    privateCode: true,
    demo: "https://fixflow.app.br",
    demoLabel: "fixflow.app.br"
  },
  {
    title: "Connect Life",
    featured: false,
    status: "",
    year: "",
    role: "",
    description:
      "E-commerce de smartphones e acessórios, com página de detalhes, carrinho e pagamento pelo Mercado Pago.",
    highlights: [
      "Checkout Pro do Mercado Pago para um produto ou para o carrinho inteiro",
      "Backend em Node.js com Express",
      "Catálogo carregado de um arquivo JSON"
    ],
    technologies: ["HTML", "CSS", "JavaScript", "Node.js", "Express", "Mercado Pago"],
    image: { src: "assets/images/connect-life.webp", width: 572, height: 335 },
    github: "https://github.com/JulioCesarViana20/ConnectLifeEletronics",
    privateCode: false,
    demo: "https://connectlifeeletronics.onrender.com/",
    demoNote: "Hospedado no plano gratuito do Render: a primeira abertura pode levar uns 30 segundos."
  },
  {
    title: "Tuba Brasil",
    featured: false,
    status: "No ar",
    year: "2026",
    role: "Criador. Código desenvolvido com Claude Code.",
    description:
      "Loja de camisetas com conta de cliente, carrinho, pagamento e um painel para o dono cuidar de produtos e pedidos.",
    highlights: [
      "Pix com QR Code na própria loja e Checkout Pro, pelo Mercado Pago",
      "Produtos, clientes e pedidos em PostgreSQL",
      "Senhas com hash scrypt, sessões assinadas e limite de tentativas no login",
      "Tubarão 3D interativo em WebGL puro, feito a partir da arte da marca",
      "Servidor em Node.js sem framework, com testes em node:test"
    ],
    technologies: ["JavaScript", "Node.js", "PostgreSQL", "Mercado Pago", "WebGL", "Render"],
    image: {
      src: "assets/images/tuba-brasil-loja.webp",
      width: 1146,
      height: 648,
      alt: "Página inicial da loja Tuba Brasil, com o tubarão 3D da marca e as camisetas à venda"
    },
    github: "",
    privateCode: true,
    demo: "https://tuba-brasil.onrender.com/",
    demoNote: "Hospedado no plano gratuito do Render: a primeira abertura pode levar cerca de um minuto."
  },
  {
    title: "Inglês Sem Fronteiras",
    featured: false,
    status: "Em desenvolvimento",
    year: "2026",
    role: "Criador. Código desenvolvido com Claude Code.",
    description:
      "Novo site para uma escola de inglês de Goiânia, com portais para alunos, responsáveis e equipe.",
    highlights: [
      "Site público com pré-matrícula e teste de nível",
      "Portais do aluno, do cliente e da escola com um só login",
      "Contas criadas só pela equipe, com convite por e-mail"
    ],
    technologies: ["Next.js", "TypeScript", "Tailwind CSS", "Supabase", "Resend", "Vercel"],
    image: {
      src: "assets/images/ingles-sem-fronteiras.webp",
      width: 1146,
      height: 648,
      alt: "Página inicial do novo site da escola Inglês Sem Fronteiras"
    },
    github: "",
    privateCode: true,
    demo: "https://ingles-sem-fronteiras.vercel.app/",
    demoNote: "Versão de demonstração: ainda não é o site oficial da escola."
  },
  {
    title: "PDFtransformer",
    featured: false,
    status: "",
    year: "",
    role: "",
    description:
      "Converte imagens em PDF direto no navegador, com pré-visualização das imagens escolhidas.",
    highlights: [
      "Geração do PDF no navegador com jsPDF",
      "Script em Python (fpdf) que faz a mesma conversão a partir de uma pasta"
    ],
    technologies: ["HTML", "CSS", "JavaScript", "jsPDF", "Python"],
    image: null,
    github: "https://github.com/JulioCesarViana20/PDFtransformer",
    privateCode: false,
    demo: "https://juliocesarviana20.github.io/PDFtransformer/"
  },
  {
    title: "shopping-cart-on-terminal",
    featured: false,
    status: "",
    year: "",
    role: "",
    description:
      "Carrinho de compras no terminal: adicionar e remover produtos, mudar quantidades e calcular o total.",
    highlights: [],
    technologies: ["JavaScript", "Node.js"],
    image: null,
    github: "https://github.com/JulioCesarViana20/shopping-cart-on-terminal",
    privateCode: false,
    demo: ""
  }
];

// Bloco "Estudos": lista simples, sem card.
const studies = [
  {
    title: "ECMAjs",
    description: "Tipos de export e import em módulos JavaScript.",
    github: "https://github.com/JulioCesarViana20/ECMAjs"
  },
  {
    title: "ModulesJavascript",
    description: "Módulos para praticar organização e reutilização de código.",
    github: "https://github.com/JulioCesarViana20/ModulesJavascript"
  },
  {
    title: "Mario Kart no terminal",
    description: "Corrida simulada no terminal com Node.js, praticando lógica e módulos.",
    github: "https://github.com/JulioCesarViana20/mario-kart"
  },
  {
    title: "Pokedex",
    description: "Consumo da PokeAPI com HTML, CSS e JavaScript, feito com a DIO.",
    github: "https://github.com/JulioCesarViana20/Pokedex",
    demo: "https://juliocesarviana20.github.io/Pokedex/"
  },
  {
    title: "train-logic",
    description: "Desafio de lógica da DIO: classificar jogadores pelo desempenho.",
    github: "https://github.com/JulioCesarViana20/train-logic"
  }
];

// details: deixe [] até ter o texto real de cada experiência.
const experiences = [
  {
    role: "Criador",
    company: "FixFlow",
    period: "2026 — atual",
    link: "https://fixflow.app.br",
    details: []
  }
];

// Formação: mesmo formato de Experiência (role = curso, company = instituição).
const education = [
  {
    role: "Curso de criação de jogos e programação básica",
    company: "Ctrl+Play",
    period: "2023 — 2024"
  }
];

const certificates = [
  {
    name: "Lógica de Programação",
    institution: "DIO / Digital Innovation One",
    date: "2025",
    description:
      "Curso introdutório com foco em lógica, algoritmos e estruturação de soluções de programação.",
    image: { src: "assets/images/cert-logica.webp", width: 772, height: 506 }
  },
  {
    name: "JavaScript",
    institution: "DIO / Digital Innovation One",
    date: "2025",
    description:
      "Certificação focada nos principais conceitos da linguagem, incluindo variáveis, funções, objetos, arrays, manipulação do DOM, eventos, lógica de programação, consumo de APIs e desenvolvimento de aplicações interativas utilizando boas práticas de programação.",
    image: { src: "assets/images/cert-javascript.webp", width: 798, height: 521 }
  }
];

const timeline = [
  {
    year: "2023",
    title: "Primeiros passos na programação",
    description: "Curso na Ctrl+Play: criação de jogos e noções básicas de programação."
  },
  {
    year: "2025",
    title: "Certificados da DIO",
    description: "Lógica de Programação e JavaScript."
  },
  {
    year: "2026",
    title: "Lançamento do FixFlow",
    description: "SaaS de gestão para pequenas empresas, em produção."
  },
  {
    year: "2026",
    title: "Lojas e sites para outros negócios",
    description: "Connect Life, Tuba Brasil e o novo site da escola Inglês Sem Fronteiras."
  }
];

const contacts = [
  { key: "email", label: "E-mail", value: profile.social.email, href: `mailto:${profile.social.email}` },
  { key: "whatsapp", label: "WhatsApp", value: "Enviar mensagem", href: profile.social.whatsapp },
  { key: "linkedin", label: "LinkedIn", value: "julio-cesar-582632360", href: profile.social.linkedin },
  { key: "github", label: "GitHub", value: "JulioCesarViana20", href: profile.social.github },
  { key: "instagram", label: "Instagram", value: "@julio_3zar", href: profile.social.instagram }
];
