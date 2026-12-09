import { PrismaClient, EventStatus, UserRole } from "@prisma/client";
import { hashPassword } from "../src/lib/password.js";

const prisma = new PrismaClient();

const CITY_LAT = -5.1478;
const CITY_LNG = -38.0976;

function coordsForIndex(index: number) {
  const angle = index * 0.85;
  return {
    latitude: CITY_LAT + Math.sin(angle) * 0.015,
    longitude: CITY_LNG + Math.cos(angle) * 0.018,
  };
}

function daysFromNow(days: number, hour: number, minute: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

const seedEvents = [
  {
    title: "Viva Limoeiro — Música na Praça",
    category: "Shows e música",
    startsAt: daysFromNow(0, 19, 30),
    place: "Praça da Matriz",
    address: "Centro, Limoeiro do Norte — CE",
    priceLabel: "Gratuito",
    isFree: true,
    organizerName: "Coletivo Viva Música",
    description:
      "Uma noite aberta de música e encontros no coração da cidade, reunindo artistas locais em apresentações de MPB, forró e música autoral. Evento demonstrativo, sujeito a confirmação.",
    imageFallback: 0,
    featured: true,
    sponsored: true,
    family: true,
  },
  {
    title: "Circuito de Corrida das Águas",
    category: "Corridas e esportes",
    startsAt: daysFromNow(1, 5, 30),
    place: "Avenida Dom Aureliano Matos",
    address: "Centro, Limoeiro do Norte — CE",
    priceLabel: "R$ 35",
    isFree: false,
    organizerName: "Runners Vale",
    description:
      "Percursos demonstrativos de 5 km e 10 km para corredores iniciantes e experientes. Concentração, aquecimento coletivo e pontos de hidratação.",
    imageFallback: 1,
    featured: true,
    registration: true,
  },
  {
    title: "Estreia da Semana — Cinema Vale",
    category: "Cultura e saraus",
    startsAt: daysFromNow(2, 19, 0),
    place: "Cinema Vale Multiplex",
    address: "Av. Monsenhor Geraldo Vale, Limoeiro do Norte — CE",
    priceLabel: "R$ 22",
    isFree: false,
    organizerName: "Cinema Vale",
    description:
      "Sessão especial de estreia com pipoca e programação cultural. Horários demonstrativos — confira a cartaz no local.",
    imageFallback: 3,
    featured: true,
    family: true,
  },
  {
    title: "Sarau Vozes do Vale",
    category: "Cultura e saraus",
    startsAt: daysFromNow(4, 19, 0),
    place: "Centro Cultural Márcio Mendonça",
    address: "Rua Cônego Bessa, Centro",
    priceLabel: "Gratuito",
    isFree: true,
    organizerName: "Casa de Saberes",
    description:
      "Poesia, literatura, música acústica e microfone aberto em um encontro dedicado à produção artística do Vale do Jaguaribe.",
    imageFallback: 2,
    featured: true,
    family: true,
  },
  {
    title: "Feira Criativa do Vale",
    category: "Feiras e exposições",
    startsAt: daysFromNow(5, 16, 0),
    place: "Praça José Osterne",
    address: "Centro, Limoeiro do Norte — CE",
    priceLabel: "Gratuito",
    isFree: true,
    organizerName: "Rede Empreende Limoeiro",
    description:
      "Produtos autorais, moda, artesanato, gastronomia e muita criatividade em uma tarde para valorizar pequenos negócios da região.",
    imageFallback: 3,
    family: true,
  },
  {
    title: "Festival Sabores de Limoeiro",
    category: "Gastronomia",
    startsAt: daysFromNow(5, 18, 0),
    place: "Arena de Eventos",
    address: "Av. Francisco Remígio, Limoeiro do Norte",
    priceLabel: "R$ 15",
    isFree: false,
    organizerName: "Associação Gastronômica do Vale",
    description:
      "Uma experiência demonstrativa com sabores regionais, cozinhas autorais, música ao vivo e espaço para toda a família.",
    imageFallback: 4,
    featured: true,
    sponsored: true,
    family: true,
  },
  {
    title: "Dia D de Vacinação Municipal",
    category: "Saúde e campanhas",
    startsAt: daysFromNow(5, 8, 0),
    place: "Unidades Básicas de Saúde",
    address: "Diversos bairros de Limoeiro do Norte",
    priceLabel: "Gratuito",
    isFree: true,
    organizerName: "Secretaria Municipal de Saúde",
    description:
      "Ação demonstrativa de atualização da caderneta de vacinação. Consulte os canais oficiais do município antes de comparecer.",
    imageFallback: 5,
    publicEvent: true,
    family: true,
    audience: "Crianças, jovens, adultos e idosos",
  },
  {
    title: "Oficina de Fotografia com Celular",
    category: "Cursos e oficinas",
    startsAt: daysFromNow(8, 18, 30),
    place: "Casa do Empreendedor",
    address: "Rua Cel. Antônio Joaquim, Centro",
    priceLabel: "Gratuito",
    isFree: true,
    organizerName: "Sebrae Local",
    description:
      "Aprenda composição, luz e edição para produzir imagens melhores usando apenas o celular. Vagas demonstrativas limitadas.",
    imageFallback: 2,
    registration: true,
  },
  {
    title: "Encontro de Carros Antigos",
    category: "Encontros e lazer",
    startsAt: daysFromNow(6, 8, 0),
    place: "Praça da Rodoviária",
    address: "Centro, Limoeiro do Norte — CE",
    priceLabel: "Gratuito",
    isFree: true,
    organizerName: "Clube Antigos do Jaguaribe",
    description:
      "Exposição de clássicos, encontro de colecionadores e programação para toda a família.",
    imageFallback: 1,
    family: true,
  },
  {
    title: "Circuito Cultural das Férias",
    category: "Eventos da Prefeitura",
    startsAt: daysFromNow(10, 17, 30),
    place: "Praça do Banco do Nordeste",
    address: "Centro, Limoeiro do Norte — CE",
    priceLabel: "Gratuito",
    isFree: true,
    organizerName: "Secretaria Municipal de Cultura",
    description:
      "Programação demonstrativa com apresentações artísticas, atividades infantis e valorização da cultura local.",
    imageFallback: 5,
    publicEvent: true,
    family: true,
    audience: "Livre",
  },
  {
    title: "Adoção Responsável no Parque",
    category: "Eventos comunitários",
    startsAt: daysFromNow(13, 9, 0),
    place: "Parque de Exposições",
    address: "Limoeiro do Norte — CE",
    priceLabel: "Gratuito",
    isFree: true,
    organizerName: "Rede Amigo Animal",
    description: "Feira comunitária de adoção responsável e orientação sobre cuidados com animais.",
    imageFallback: 4,
    family: true,
  },
] as const;

async function main() {
  const email = "demo@viva.local";
  const passwordHash = await hashPassword("demo1234");

  const creator = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      passwordHash,
      name: "VIVA Demo",
      role: UserRole.professional,
      professionalProfile: {
        create: {
          businessName: "Plataforma VIVA",
          category: "Organizador",
        },
      },
    },
  });

  await prisma.event.deleteMany({ where: { creatorId: creator.id } });

  for (const [index, e] of seedEvents.entries()) {
    const { latitude, longitude } = coordsForIndex(index);
    await prisma.event.create({
      data: {
        creatorId: creator.id,
        title: e.title,
        category: e.category,
        description: e.description,
        startsAt: e.startsAt,
        place: e.place,
        address: e.address,
        latitude,
        longitude,
        isFree: e.isFree,
        priceLabel: e.priceLabel,
        imageFallback: e.imageFallback,
        status: EventStatus.published,
        featured: "featured" in e ? e.featured : false,
        sponsored: "sponsored" in e ? e.sponsored : false,
        publicEvent: "publicEvent" in e ? e.publicEvent : false,
        family: "family" in e ? e.family : false,
        registration: "registration" in e ? e.registration : false,
        audience: "audience" in e ? e.audience : null,
        organizerName: e.organizerName,
      },
    });
  }

  console.log(`Seed: ${seedEvents.length} eventos publicados (criador ${email})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());