// Popula o banco com rotas FICTÍCIAS de bairros de Belém, só para visualizar a interface.
// Os horários e paradas não correspondem à coleta real. Pode ser executado várias vezes:
// apaga as rotas e caminhões de demonstração anteriores antes de recriar.
import { prisma } from "../database/prisma.ts"

const DEMO_MARK = "[DEMO]"

type Stop = { name: string; address: string; latitude: number; longitude: number }
type DemoRoute = {
  region: string
  name: string
  truck: string
  weekdays: number[] // 1 = segunda ... 7 = domingo
  startTime: string
  endTime: string
  stops: Stop[]
}

const trucks = [
  { code: "DEMO-01", name: "Caminhão Demo 01", licensePlate: "DEM0A01" },
  { code: "DEMO-02", name: "Caminhão Demo 02", licensePlate: "DEM0A02" },
  { code: "DEMO-03", name: "Caminhão Demo 03", licensePlate: "DEM0A03" },
]

const routes: DemoRoute[] = [
  {
    region: "Nazaré",
    name: "Nazaré - Noturna",
    truck: "DEMO-01",
    weekdays: [1, 3, 5],
    startTime: "19:00",
    endTime: "23:00",
    stops: [
      { name: "Basílica de Nazaré", address: "Praça Justo Chermont", latitude: -1.4526, longitude: -48.4791 },
      { name: "Av. Nazaré com Generalíssimo", address: "Av. Nazaré", latitude: -1.4521, longitude: -48.4845 },
      { name: "Av. Gentil Bittencourt", address: "Av. Gentil Bittencourt", latitude: -1.4555, longitude: -48.4820 },
    ],
  },
  {
    region: "Umarizal",
    name: "Umarizal - Noturna",
    truck: "DEMO-01",
    weekdays: [2, 4, 6],
    startTime: "19:00",
    endTime: "23:30",
    stops: [
      { name: "Av. Doca de Souza Franco", address: "Av. Visconde de Souza Franco", latitude: -1.4440, longitude: -48.4890 },
      { name: "Tv. Dom Pedro I", address: "Tv. Dom Pedro I", latitude: -1.4425, longitude: -48.4840 },
      { name: "Av. Senador Lemos", address: "Av. Senador Lemos", latitude: -1.4385, longitude: -48.4860 },
    ],
  },
  {
    region: "Batista Campos",
    name: "Batista Campos - Diurna",
    truck: "DEMO-02",
    weekdays: [1, 3, 5],
    startTime: "07:00",
    endTime: "12:00",
    stops: [
      { name: "Praça Batista Campos", address: "Praça Batista Campos", latitude: -1.4598, longitude: -48.4905 },
      { name: "Av. Serzedelo Corrêa", address: "Av. Serzedelo Corrêa", latitude: -1.4570, longitude: -48.4920 },
      { name: "Tv. Padre Eutíquio", address: "Tv. Padre Eutíquio", latitude: -1.4630, longitude: -48.4930 },
    ],
  },
  {
    region: "Marco",
    name: "Marco - Diurna",
    truck: "DEMO-02",
    weekdays: [2, 4, 6],
    startTime: "07:00",
    endTime: "13:00",
    stops: [
      { name: "Av. Almirante Barroso", address: "Av. Almirante Barroso", latitude: -1.4420, longitude: -48.4620 },
      { name: "Tv. Mauriti", address: "Tv. Mauriti", latitude: -1.4380, longitude: -48.4660 },
      { name: "Av. Duque de Caxias", address: "Av. Duque de Caxias", latitude: -1.4350, longitude: -48.4600 },
    ],
  },
  {
    region: "Pedreira",
    name: "Pedreira - Vespertina",
    truck: "DEMO-03",
    weekdays: [1, 3, 5],
    startTime: "13:00",
    endTime: "18:00",
    stops: [
      { name: "Av. Pedro Miranda", address: "Av. Pedro Miranda", latitude: -1.4300, longitude: -48.4730 },
      { name: "Tv. Humaitá", address: "Tv. Humaitá", latitude: -1.4330, longitude: -48.4700 },
      { name: "Av. Marquês de Herval", address: "Av. Marquês de Herval", latitude: -1.4280, longitude: -48.4760 },
    ],
  },
  {
    region: "Cidade Velha",
    name: "Cidade Velha - Noturna",
    truck: "DEMO-03",
    weekdays: [2, 4, 6],
    startTime: "18:00",
    endTime: "22:00",
    stops: [
      { name: "Praça Dom Frei Caetano Brandão", address: "Praça Frei Caetano Brandão", latitude: -1.4555, longitude: -48.5045 },
      { name: "Rua Dr. Malcher", address: "Rua Dr. Malcher", latitude: -1.4575, longitude: -48.5020 },
      { name: "Av. Almirante Tamandaré", address: "Av. Almirante Tamandaré", latitude: -1.4540, longitude: -48.4985 },
    ],
  },
  {
    region: "Marambaia",
    name: "Marambaia - Noturna",
    truck: "DEMO-01",
    weekdays: [1, 2, 3, 4, 5, 6],
    startTime: "18:00",
    endTime: "23:00",
    stops: [
      { name: "Av. Augusto Montenegro (início)", address: "Av. Augusto Montenegro", latitude: -1.3990, longitude: -48.4560 },
      { name: "Rod. Mário Covas", address: "Rod. Mário Covas", latitude: -1.3950, longitude: -48.4430 },
      { name: "Tv. WE-01", address: "Conjunto Marambaia", latitude: -1.4010, longitude: -48.4480 },
    ],
  },
  {
    region: "Guamá",
    name: "Guamá - Diurna",
    truck: "DEMO-02",
    weekdays: [1, 3, 5, 7],
    startTime: "06:00",
    endTime: "11:00",
    stops: [
      { name: "Av. José Bonifácio", address: "Av. José Bonifácio", latitude: -1.4660, longitude: -48.4720 },
      { name: "Rua Barão de Igarapé-Miri", address: "Rua Barão de Igarapé-Miri", latitude: -1.4710, longitude: -48.4690 },
      { name: "Av. Perimetral (UFPA)", address: "Av. Perimetral", latitude: -1.4740, longitude: -48.4580 },
    ],
  },
]

const truckIds = new Map<string, string>()

await prisma.$transaction(async (tx) => {
  await tx.collectionRoute.deleteMany({ where: { description: { startsWith: DEMO_MARK } } })

  for (const truck of trucks) {
    const saved = await tx.truck.upsert({
      where: { code: truck.code },
      update: { name: truck.name, active: true },
      create: truck,
    })
    truckIds.set(truck.code, saved.id)
  }

  for (const route of routes) {
    await tx.collectionRoute.create({
      data: {
        name: route.name,
        region: route.region,
        description: `${DEMO_MARK} Rota fictícia para demonstração`,
        truckId: truckIds.get(route.truck) ?? null,
        stops: {
          create: route.stops.map((stop, index) => ({ ...stop, order: index + 1 })),
        },
        schedules: {
          create: route.weekdays.map((weekday) => ({
            weekday,
            startTime: route.startTime,
            endTime: route.endTime,
          })),
        },
      },
    })
  }
})

console.log(`${routes.length} rotas de demonstração criadas (${trucks.length} caminhões DEMO).`)
await prisma.$disconnect()
