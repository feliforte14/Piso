-- Datos inventados. Las fechas parten del día en que se crea la base.
set time zone 'America/Argentina/Buenos_Aires';

insert into cliente (nombre, telefono) values
  ('Marta Giordano', '5493585550101'), ('Rubén Pereyra', '5493585550102'), ('La Aurora SA', '5493585550103'),
  ('Hnos. Bertorello', '5493585550104'), ('Silvia Quiroga', '5493585550105'), ('Daniel Fusero', '5493585550106');

insert into lote (cliente_id, nombre, localidad, latitud, longitud, hectareas) values
  (1, 'El Ombú',       'Holmberg',        -33.21, -64.44,  95),
  (2, 'La Loma',       'Sampacho',        -33.38, -64.72, 120),
  (3, 'Lote 7',        'Bulnes',          -33.50, -64.68, 140),
  (4, 'Don Aldo',      'Coronel Moldes',  -33.62, -64.60, 180),
  (5, 'Santa Rita',    'Adelia María',    -33.63, -64.02, 110),
  (6, 'Los Teros',     'General Cabrera', -32.81, -63.87,  80),
  (1, 'Bajo del Tala', 'Holmberg',        -33.23, -64.47,  60),
  (3, 'La Tapera',     'Las Higueras',    -33.09, -64.29,  70);

insert into maquina (nombre, labor) values
  ('Sembradora 1', 'SIEMBRA'), ('Sembradora 2', 'SIEMBRA'), ('Pulverizadora', 'PULVERIZACION');

insert into trabajo (lote_id, maquina_id, cultivo, fecha_inicio, duracion_dias, fecha_limite) values
  (1, 1, 'maíz tardío',        current_date,     2, current_date + 8),
  (2, 1, 'soja de segunda',    current_date + 2, 2, current_date + 6),
  (3, 1, 'soja de segunda',    current_date + 5, 2, current_date + 9),
  (4, 2, 'maíz tardío',        current_date,     3, current_date + 7),
  (5, 2, 'soja de segunda',    current_date + 4, 2, current_date + 8),
  (6, 3, 'barbecho para soja', current_date,     1, current_date + 3),
  (7, 3, 'soja',               current_date + 1, 1, current_date + 1),
  (8, 3, 'maíz',               current_date + 3, 1, current_date + 5);

insert into lectura (lote_id, lluvia_mm, humedad_pct) values (3, 4, 24), (1, 42, 41);
insert into imprevisto (tipo, lote_id, desde, dias, radio_km, detalle, origen, estado)
  values ('LLUVIA', 1, current_date, 2, 10, 'Sensor: 42 mm, humedad 41 %', 'SENSOR', 'SUGERIDO');
insert into evento (texto) values ('Se cargó la agenda de la semana.');
