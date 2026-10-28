import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { parseCSV, exportToCSV } from '../js/data/csv-parser.js';
import { parseColombianSMS, normalizeCopAmount, inferCategory } from '../js/data/sms-parser.js';

describe('Tier 3: Data Ingestion Parsers (CSV & Colombian SMS Notifications)', () => {
  describe('Colombian Bank & Digital Wallet SMS Parser (parseColombianSMS)', () => {
    it('parses realistic Bancolombia purchase notifications', () => {
      // Test 1: Standard Bancolombia transaction with text merchant
      const sms1 = 'Bancolombia le informa compra por $12.000 en PAPELERIA CENTRAL 16/10/2026 14:30 Tarj *1234.';
      const parsed1 = parseColombianSMS(sms1);

      assert.ok(parsed1, 'Must successfully parse Bancolombia SMS');
      assert.equal(parsed1.amount, 12000, 'Must extract exact amount in COP');
      assert.equal(parsed1.paymentMethod, 'Bancolombia');
      assert.match(parsed1.description, /PAPELERIA CENTRAL/i, 'Must extract merchant description');
      assert.equal(parsed1.planned, false, 'SMS import should default to unplanned');
      assert.equal(parsed1.category, 'Fotocopias / Impresiones');

      // Test 2: Notification mentioning Tienda D1 (checking amount, payment method, and description)
      const sms2 = 'Bancolombia le informa compra por $15.000 en TIENDA D1 el 16/10/2026 14:30. Tarj *1234';
      const parsed2 = parseColombianSMS(sms2);

      assert.ok(parsed2);
      assert.equal(parsed2.amount, 15000);
      assert.equal(parsed2.paymentMethod, 'Bancolombia');
      assert.ok(
        /TIENDA D1/i.test(parsed2.description) || /Bancolombia/i.test(parsed2.description),
        'Description should capture merchant or Bancolombia transaction'
      );
    });

    it('parses realistic Nequi payment and transfer notifications', () => {
      // Test 1: Nequi payment in coffee shop
      const smsPayment = 'Nequi: Pagaste $8.500 en TOSTAO CAFE Y PAN con tu disponible. 16/10/2026 10:15.';
      const parsedPay = parseColombianSMS(smsPayment);

      assert.ok(parsedPay, 'Must parse Nequi payment SMS');
      assert.equal(parsedPay.amount, 8500);
      assert.equal(parsedPay.paymentMethod, 'Nequi');
      assert.match(parsedPay.description, /TOSTAO CAFE/i);
      assert.equal(parsedPay.category, 'Cafetería / Tinto');

      // Test 2: Nequi payment to bakery (per dispatch specification: "Nequi: Pagaste $8.500 a PANADERIA...")
      const smsEnvio = 'Nequi: Pagaste $8.500 a PANADERIA con tu disponible. Ref: 98765432.';
      const parsedEnvio = parseColombianSMS(smsEnvio);

      assert.ok(parsedEnvio);
      assert.equal(parsedEnvio.amount, 8500);
      assert.equal(parsedEnvio.paymentMethod, 'Nequi');
      assert.match(parsedEnvio.description, /PANADERIA/i);
      assert.equal(parsedEnvio.category, 'Empanadas / Refrigerio');
    });

    it('parses realistic Daviplata purchase and payment notifications', () => {
      const sms1 = 'DaviPlata: Realizaste una compra por $12.000 en CAFETERIA USB. Tu nuevo saldo es $45.000.';
      const parsed1 = parseColombianSMS(sms1);

      assert.ok(parsed1, 'Must parse Daviplata purchase SMS');
      assert.equal(parsed1.amount, 12000);
      assert.equal(parsed1.paymentMethod, 'Daviplata');
      assert.match(parsed1.description, /CAFETERIA USB/i);
      assert.equal(parsed1.category, 'Cafetería / Tinto');

      const sms2 = 'DaviPlata: Pago exitoso por $7.500 a Fotocopias San Buena.';
      const parsed2 = parseColombianSMS(sms2);

      assert.ok(parsed2);
      assert.equal(parsed2.amount, 7500);
      assert.equal(parsed2.paymentMethod, 'Daviplata');
      assert.match(parsed2.description, /Fotocopias San Buena/i);
      assert.equal(parsed2.category, 'Fotocopias / Impresiones');
    });

    it('parses realistic Dale! notifications', () => {
      const sms = 'dale! informa compra por $9.000 en OXXO 106. Tu nuevo saldo es $30.000.';
      const parsed = parseColombianSMS(sms);

      assert.ok(parsed, 'Must parse Dale! SMS');
      assert.equal(parsed.amount, 9000);
      assert.equal(parsed.paymentMethod, 'Dale');
      assert.match(parsed.description, /OXXO 106/i);
      assert.equal(parsed.category, 'Snacks / Tienda Oxxo');
    });

    it('normalizes COP amounts with periods, commas, and currency symbols', () => {
      assert.equal(normalizeCopAmount('$15.000'), 15000);
      assert.equal(normalizeCopAmount('$ 20.000 COP'), 20000);
      assert.equal(normalizeCopAmount('$8,500'), 8500);
      assert.equal(normalizeCopAmount('12000'), 12000);
      assert.equal(normalizeCopAmount('$1.250.000'), 1250000);
      assert.equal(normalizeCopAmount(''), 0);
      assert.equal(normalizeCopAmount(null), 0);
    });

    it('infers realistic university student categories from merchant keywords', () => {
      assert.equal(inferCategory('Tostao Centro'), 'Cafetería / Tinto');
      assert.equal(inferCategory('Empanadas El Paisa'), 'Empanadas / Refrigerio');
      assert.equal(inferCategory('Fotocopias Biblioteca'), 'Fotocopias / Impresiones');
      assert.equal(inferCategory('Almuerzo Corrientazo Doña Luz'), 'Almuerzo / Corrientazo');
      assert.equal(inferCategory('Recarga TuLlave SITP'), 'Transporte');
      assert.equal(inferCategory('Tienda D1 Calle 45'), 'Snacks / Tienda Oxxo');
      assert.equal(inferCategory('Farmacia'), 'Otro');
    });

    it('rejects text without monetary amounts or non-financial messages gracefully', () => {
      assert.equal(parseColombianSMS('Tu clave dinámica ha sido activada con éxito'), null);
      assert.equal(parseColombianSMS('Bienvenido al portal de tu banco'), null);
      assert.equal(parseColombianSMS('Estimado cliente, actualice sus datos en la sucursal más cercana'), null);
      assert.equal(parseColombianSMS('Bienvenido a tu nuevo plan móvil universitario'), null);
      assert.equal(parseColombianSMS(''), null);
      assert.equal(parseColombianSMS(null), null);
      assert.equal(parseColombianSMS(12345), null);
    });
  });

  describe('CSV File Parser and Exporter (parseCSV & exportToCSV)', () => {
    it('parses standard comma-separated CSV with emotional check-in fields', () => {
      const csv = [
        'fecha,monto,categoria,metodo_pago,planeado,valencia,activacion,emocion,disparador,descripcion',
        '2026-10-16 10:15,8000,Cafetería,Nequi,no,-2,5,estrés,estudio/exámenes,Café antes de parcial',
        '2026-10-16 12:30,12000,Almuerzo,Daviplata,si,1,2,tranquilidad,social/amigos,Snack con amigos'
      ].join('\n');

      const expenses = parseCSV(csv);

      assert.equal(expenses.length, 2, 'Should parse 2 records');

      // Record 1
      assert.equal(expenses[0].amount, 8000);
      assert.equal(expenses[0].category, 'Cafetería');
      assert.equal(expenses[0].paymentMethod, 'Nequi');
      assert.equal(expenses[0].planned, false);
      assert.equal(expenses[0].valence, -2);
      assert.equal(expenses[0].arousal, 5);
      assert.equal(expenses[0].emotion, 'estrés');
      assert.equal(expenses[0].trigger, 'estudio/exámenes');
      assert.equal(expenses[0].description, 'Café antes de parcial');

      // Record 2
      assert.equal(expenses[1].amount, 12000);
      assert.equal(expenses[1].category, 'Almuerzo');
      assert.equal(expenses[1].paymentMethod, 'Daviplata');
      assert.equal(expenses[1].planned, true);
      assert.equal(expenses[1].valence, 1);
      assert.equal(expenses[1].arousal, 2);
    });

    it('parses semicolon-separated CSV with Colombian number formatting (15.000)', () => {
      const csv = [
        'fecha;monto;categoria;metodo;planeado;valencia;activacion;arrepentimiento;valencia_despues',
        '2026-10-16 14:00;15.000;Transporte;Efectivo;no;-1;3;4;1'
      ].join('\n');

      const expenses = parseCSV(csv);

      assert.equal(expenses.length, 1);
      assert.equal(expenses[0].amount, 15000, 'Should normalize 15.000 to integer 15000');
      assert.equal(expenses[0].category, 'Transporte');
      assert.equal(expenses[0].paymentMethod, 'Efectivo');
      assert.equal(expenses[0].planned, false);
      assert.equal(expenses[0].valence, -1);
      assert.equal(expenses[0].arousal, 3);
      assert.equal(expenses[0].regret, 4);
      assert.equal(expenses[0].valence_after, 1);
    });

    it('handles quoted cells containing commas, quotes, and whitespace correctly', () => {
      const csv = [
        'fecha,monto,categoria,metodo_pago,planeado,valencia,activacion,descripcion',
        '"2026-10-16 16:00","9.500","Snacks, Bebidas y Café","Nequi","no",-2,4,"Compra de café, galleta y agua"'
      ].join('\n');

      const expenses = parseCSV(csv);

      assert.equal(expenses.length, 1);
      assert.equal(expenses[0].amount, 9500);
      assert.equal(expenses[0].category, 'Snacks, Bebidas y Café');
      assert.equal(expenses[0].description, 'Compra de café, galleta y agua');
    });

    it('correctly maps boolean variations for planned column (si, sí, true, 1 vs no, false, 0)', () => {
      const csv = [
        'monto,planeado',
        '1000,si',
        '2000,sí',
        '3000,true',
        '4000,1',
        '5000,no',
        '6000,false',
        '7000,0'
      ].join('\n');

      const expenses = parseCSV(csv);
      assert.equal(expenses.length, 7);

      assert.equal(expenses[0].planned, true);
      assert.equal(expenses[1].planned, true);
      assert.equal(expenses[2].planned, true);
      assert.equal(expenses[3].planned, true);
      assert.equal(expenses[4].planned, false);
      assert.equal(expenses[5].planned, false);
      assert.equal(expenses[6].planned, false);
    });

    it('handles bank statements without emotional check-in fields gracefully', () => {
      const bankCsv = [
        'fecha,monto,descripcion',
        '2026-10-16 09:00,5000,Recarga SITP',
        '2026-10-16 13:00,18000,Almuerzo Ejecutivo'
      ].join('\n');

      const expenses = parseCSV(bankCsv);
      assert.equal(expenses.length, 2);
      assert.equal(expenses[0].amount, 5000);
      assert.equal(expenses[0].valence, undefined, 'Valence should be undefined if not provided');
      assert.equal(expenses[0].arousal, undefined, 'Arousal should be undefined if not provided');
    });

    it('returns empty array on empty string, whitespace, or invalid content', () => {
      assert.deepEqual(parseCSV(''), []);
      assert.deepEqual(parseCSV('   \n  \n'), []);
      assert.deepEqual(parseCSV(null), []);
      assert.deepEqual(parseCSV('only_one_header_line'), []);
    });

    it('exports expenses to CSV and verifies lossless round-trip parsing', () => {
      const original = [
        {
          id: 'test-1',
          timestamp: '2026-10-16T15:00:00.000Z',
          amount: 8000,
          category: 'Cafetería / Tinto',
          paymentMethod: 'Nequi',
          planned: false,
          valence: -2,
          arousal: 5,
          emotion: 'estrés',
          trigger: 'estudio/exámenes',
          regret: 4,
          valence_after: 1,
          description: 'Café cargado'
        },
        {
          id: 'test-2',
          timestamp: '2026-10-16T18:00:00.000Z',
          amount: 12000,
          category: 'Almuerzo / Corrientazo',
          paymentMethod: 'Daviplata',
          planned: true,
          valence: 1,
          arousal: 2,
          emotion: 'calma',
          trigger: 'social/amigos',
          regret: 1,
          valence_after: 1,
          description: 'Almuerzo compartido'
        }
      ];

      const csvString = exportToCSV(original);
      assert.ok(typeof csvString === 'string');
      assert.match(csvString, /fecha,monto,categoria/);

      const parsedBack = parseCSV(csvString);
      assert.equal(parsedBack.length, 2);

      assert.equal(parsedBack[0].amount, original[0].amount);
      assert.equal(parsedBack[0].category, original[0].category);
      assert.equal(parsedBack[0].planned, original[0].planned);
      assert.equal(parsedBack[0].valence, original[0].valence);
      assert.equal(parsedBack[0].arousal, original[0].arousal);
      assert.equal(parsedBack[0].regret, original[0].regret);
      assert.equal(parsedBack[0].valence_after, original[0].valence_after);

      assert.equal(parsedBack[1].amount, original[1].amount);
      assert.equal(parsedBack[1].planned, original[1].planned);
      assert.equal(parsedBack[1].valence, original[1].valence);
    });
  });
});
