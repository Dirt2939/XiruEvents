import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const rootDir = resolve(process.cwd());
const seedUser = {
  email: 'xiruevents.demo@gmail.com',
  password: 'XiruDemo@2026',
  name: 'Usuário Demo'
};

function parseEnv() {
  const envPath = resolve(rootDir, '.env');
  const file = readFileSync(envPath, 'utf8');
  return file
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .reduce((env, line) => {
      const index = line.indexOf('=');
      if (index === -1) return env;
      env[line.slice(0, index).trim()] = line.slice(index + 1).trim().replace(/^["']|["']$/g, '');
      return env;
    }, {});
}

function assertConfig(env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    throw new Error('Preencha SUPABASE_URL e SUPABASE_ANON_KEY no .env antes de rodar o seed.');
  }
}

async function findUserByEmail(admin, email) {
  let page = 1;
  while (page < 20) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw error;

    const user = data.users.find((item) => item.email === email);
    if (user) return user;
    if (data.users.length < 100) return null;
    page += 1;
  }
  return null;
}

async function getAdminSeedClient(env) {
  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  let user = await findUserByEmail(admin, seedUser.email);
  if (!user) {
    const created = await admin.auth.admin.createUser({
      email: seedUser.email,
      password: seedUser.password,
      email_confirm: true,
      user_metadata: { name: seedUser.name }
    });
    if (created.error) throw created.error;
    user = created.data.user;
  } else {
    const updated = await admin.auth.admin.updateUserById(user.id, {
      password: seedUser.password,
      email_confirm: true,
      user_metadata: { name: seedUser.name }
    });
    if (updated.error) throw updated.error;
    user = updated.data.user;
  }

  return { supabase: admin, user };
}

async function getSeedClient(env) {
  if (env.SUPABASE_SERVICE_ROLE_KEY) {
    return getAdminSeedClient(env);
  }

  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);

  const signIn = await supabase.auth.signInWithPassword({
    email: seedUser.email,
    password: seedUser.password
  });

  if (!signIn.error) {
    return { supabase, user: signIn.data.user };
  }

  const signInMessage = signIn.error.message.toLowerCase();
  if (signInMessage.includes('email not confirmed')) {
    throw new Error(
      `O usuário demo existe, mas o e-mail ainda não foi confirmado. Confirme ${seedUser.email} em Authentication > Users no Supabase, ou adicione SUPABASE_SERVICE_ROLE_KEY ao .env e rode o seed novamente.`
    );
  }

  if (!signInMessage.includes('invalid login credentials')) {
    throw signIn.error;
  }

  const signUp = await supabase.auth.signUp({
    email: seedUser.email,
    password: seedUser.password,
    options: { data: { name: seedUser.name } }
  });

  if (signUp.error) {
    throw signUp.error;
  }

  const createdSignIn = await supabase.auth.signInWithPassword({
    email: seedUser.email,
    password: seedUser.password
  });

  if (!createdSignIn.error) {
    return { supabase, user: createdSignIn.data.user };
  }

  throw new Error(
    `Usuário demo criado, mas ainda não autenticado. Confirme ${seedUser.email} em Authentication > Users no Supabase, ou adicione SUPABASE_SERVICE_ROLE_KEY ao .env e rode o seed novamente. Detalhe: ${createdSignIn.error.message}`
  );
}

const events = [
  {
    name: 'Churrasco Serra',
    category: 'Churrasco',
    theme_color: '#C9A646',
    location: 'Gramado, RS',
    event_date: '2025-07-18',
    participants: ['Ana Paula', 'Bruno Silva', 'Carla Souza', 'Diego Ramos', 'Elisa Nunes', 'Fernando Lima'],
    purchases: [
      ['Ana Paula', 'Carnes nobres', 1, 420],
      ['Bruno Silva', 'Carvão e gelo', 1, 86],
      ['Diego Ramos', 'Bebidas sem álcool', 1, 132],
      ['Elisa Nunes', 'Pães e acompanhamentos', 1, 118]
    ],
    payments: [
      ['Carla Souza', 'Ana Paula', 126, 'PIX'],
      ['Fernando Lima', 'Bruno Silva', 80, 'Dinheiro']
    ]
  },
  {
    name: 'Aniversário da Marina',
    category: 'Aniversário',
    theme_color: '#D8A14A',
    location: 'Porto Alegre, RS',
    event_date: '2025-08-03',
    participants: ['Marina Costa', 'João Pedro', 'Luiza Rocha', 'Mateus Klein', 'Sofia Mendes'],
    purchases: [
      ['Marina Costa', 'Decoração', 1, 260],
      ['João Pedro', 'Salgados', 1, 340],
      ['Luiza Rocha', 'Bolo', 1, 180],
      ['Sofia Mendes', 'Bebidas', 1, 210]
    ],
    payments: [
      ['Mateus Klein', 'João Pedro', 146, 'PIX'],
      ['Sofia Mendes', 'Marina Costa', 65, 'Cartão']
    ]
  },
  {
    name: 'Jantar dos Amigos',
    category: 'Jantar',
    theme_color: '#BFA36A',
    location: 'Caxias do Sul, RS',
    event_date: '2025-08-21',
    participants: ['Rafael Dias', 'Camila Torres', 'Henrique Alves', 'Bianca Freitas'],
    purchases: [
      ['Rafael Dias', 'Massas artesanais', 1, 190],
      ['Camila Torres', 'Vinhos', 1, 320],
      ['Bianca Freitas', 'Entradas', 1, 96]
    ],
    payments: [
      ['Henrique Alves', 'Camila Torres', 107, 'PIX']
    ]
  },
  {
    name: 'Formatura ADS',
    category: 'Formatura',
    theme_color: '#C9A646',
    location: 'Novo Hamburgo, RS',
    event_date: '2025-09-12',
    participants: ['Alice Weber', 'Gabriel Martins', 'Laura Pires', 'Nicolas Cardoso', 'Vitória Lopes', 'Pedro Bueno', 'Isabela Farias'],
    purchases: [
      ['Alice Weber', 'Reserva do salão', 1, 900],
      ['Gabriel Martins', 'Buffet inicial', 1, 1250],
      ['Laura Pires', 'Convites', 1, 240],
      ['Pedro Bueno', 'Som e iluminação', 1, 680]
    ],
    payments: [
      ['Nicolas Cardoso', 'Alice Weber', 226, 'PIX'],
      ['Vitória Lopes', 'Gabriel Martins', 178, 'Cartão'],
      ['Isabela Farias', 'Pedro Bueno', 120, 'Dinheiro']
    ]
  },
  {
    name: 'Viagem Praia do Rosa',
    category: 'Viagem',
    theme_color: '#C1A45F',
    location: 'Imbituba, SC',
    event_date: '2025-10-09',
    participants: ['Thiago Reis', 'Paula Martins', 'Renata Lima', 'Gustavo Azevedo', 'Marcela Vieira'],
    purchases: [
      ['Thiago Reis', 'Hospedagem', 1, 1600],
      ['Paula Martins', 'Mercado', 1, 430],
      ['Gustavo Azevedo', 'Combustível', 1, 520]
    ],
    payments: [
      ['Renata Lima', 'Thiago Reis', 320, 'PIX'],
      ['Marcela Vieira', 'Gustavo Azevedo', 110, 'PIX'],
      ['Paula Martins', 'Thiago Reis', 210, 'Cartão']
    ]
  }
];

events.forEach((event) => {
  event.status = 'closed';
  event.expected_participants = event.expected_participants ?? event.participants.length;
});

async function insertEvent(supabase, user, eventSeed) {
  const { data: event, error: eventError } = await supabase
    .from('events')
    .insert({
      organizer_id: user.id,
      name: eventSeed.name,
      category: eventSeed.category,
      theme_color: eventSeed.theme_color,
      expected_participants: eventSeed.expected_participants ?? eventSeed.participants.length,
      location: eventSeed.location,
      event_date: eventSeed.event_date,
      status: 'open'
    })
    .select()
    .single();

  if (eventError) throw eventError;

  const participantRows = eventSeed.participants.map((name, index) => ({
    event_id: event.id,
    name,
    email: `${name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '.')}@demo.local`,
    phone: `(51) 9${String(index + 1).padStart(4, '0')}-${String(1000 + index).padStart(4, '0')}`
  }));

  const { data: participants, error: participantsError } = await supabase
    .from('event_participants')
    .insert(participantRows)
    .select();

  if (participantsError) throw participantsError;

  const participantByName = new Map(participants.map((participant) => [participant.name, participant]));

  const purchaseRows = eventSeed.purchases.map(([buyerName, name, quantity, unitValue]) => ({
    event_id: event.id,
    participant_id: participantByName.get(buyerName).id,
    name,
    quantity,
    unit_value: unitValue,
    total_value: quantity * unitValue
  }));

  const { data: purchases, error: purchasesError } = await supabase.from('purchases').insert(purchaseRows).select();
  if (purchasesError) throw purchasesError;

  const purchaseConsumerRows = purchases.flatMap((purchase) =>
    participants.map((participant) => ({
      event_id: event.id,
      purchase_id: purchase.id,
      participant_id: participant.id
    }))
  );
  const { error: purchaseConsumersError } = await supabase.from('purchase_consumers').insert(purchaseConsumerRows);
  if (purchaseConsumersError) throw purchaseConsumersError;

  const paymentRows = eventSeed.payments.map(([payerName, receiverName, value, method]) => ({
    event_id: event.id,
    payer_id: participantByName.get(payerName).id,
    receiver_id: participantByName.get(receiverName).id,
    value,
    method,
    status: 'paid',
    paid_at: new Date().toISOString()
  }));

  if (paymentRows.length) {
    const { error: paymentsError } = await supabase.from('simulated_payments').insert(paymentRows);
    if (paymentsError) throw paymentsError;
  }

  if (eventSeed.status === 'closed') {
    const { data: closedEvent, error: closeError } = await supabase
      .from('events')
      .update({ status: 'closed' })
      .eq('id', event.id)
      .select()
      .single();
    if (closeError) throw closeError;
    return closedEvent;
  }

  return event;
}

async function clearPreviousSeed(supabase, user) {
  const names = events.map((event) => event.name);
  const { error } = await supabase.from('events').delete().eq('organizer_id', user.id).in('name', names);
  if (error) throw error;
}

async function main() {
  const env = parseEnv();
  assertConfig(env);

  const { supabase, user } = await getSeedClient(env);
  await clearPreviousSeed(supabase, user);

  const created = [];
  for (const eventSeed of events) {
    created.push(await insertEvent(supabase, user, eventSeed));
  }

  console.log('Seed concluído.');
  console.log(`Usuário: ${seedUser.email}`);
  console.log(`Senha: ${seedUser.password}`);
  console.log(`Eventos criados: ${created.length}`);
  created.forEach((event) => console.log(`- ${event.name}`));
}

main().catch((error) => {
  console.error('Falha ao executar seed.');
  if (error.message.includes("Could not find the table 'public.events'")) {
    console.error('As tabelas ainda não foram criadas no Supabase. Aplique a migração em supabase/migrations ou configure DATABASE_URL e rode npm run db:migrate.');
    process.exit(1);
  }
  console.error(error.message);
  process.exit(1);
});
