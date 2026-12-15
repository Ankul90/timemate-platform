-- TimeMate country/profile integrity: complete IANA timezone catalog and synchronized companion location.
begin;

create table if not exists public.timemate_country_timezones (
  country_code text not null references public.timemate_country_catalog(country_code) on update cascade on delete cascade,
  timezone text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (country_code, timezone)
);

insert into public.timemate_country_timezones(country_code, timezone)
values
('AC','Atlantic/St_Helena'),
('AD','Europe/Andorra'),
('AE','Asia/Dubai'),
('AF','Asia/Kabul'),
('AG','America/Antigua'),
('AI','America/Anguilla'),
('AL','Europe/Tirane'),
('AM','Asia/Yerevan'),
('AO','Africa/Luanda'),
('AR','America/Argentina/Buenos_Aires'),
('AR','America/Argentina/Catamarca'),
('AR','America/Argentina/Cordoba'),
('AR','America/Argentina/Jujuy'),
('AR','America/Argentina/La_Rioja'),
('AR','America/Argentina/Mendoza'),
('AR','America/Argentina/Rio_Gallegos'),
('AR','America/Argentina/Salta'),
('AR','America/Argentina/San_Juan'),
('AR','America/Argentina/San_Luis'),
('AR','America/Argentina/Tucuman'),
('AR','America/Argentina/Ushuaia'),
('AS','Pacific/Pago_Pago'),
('AT','Europe/Vienna'),
('AU','Antarctica/Macquarie'),
('AU','Australia/Adelaide'),
('AU','Australia/Brisbane'),
('AU','Australia/Broken_Hill'),
('AU','Australia/Currie'),
('AU','Australia/Darwin'),
('AU','Australia/Eucla'),
('AU','Australia/Hobart'),
('AU','Australia/Lindeman'),
('AU','Australia/Lord_Howe'),
('AU','Australia/Melbourne'),
('AU','Australia/Perth'),
('AU','Australia/Sydney'),
('AW','America/Aruba'),
('AX','Europe/Mariehamn'),
('AZ','Asia/Baku'),
('BA','Europe/Sarajevo'),
('BB','America/Barbados'),
('BD','Asia/Dhaka'),
('BE','Europe/Brussels'),
('BF','Africa/Ouagadougou'),
('BG','Europe/Sofia'),
('BH','Asia/Bahrain'),
('BI','Africa/Bujumbura'),
('BJ','Africa/Porto-Novo'),
('BL','America/St_Barthelemy'),
('BM','Atlantic/Bermuda'),
('BN','Asia/Brunei'),
('BO','America/La_Paz'),
('BQ','America/Kralendijk'),
('BR','America/Araguaina'),
('BR','America/Bahia'),
('BR','America/Belem'),
('BR','America/Boa_Vista'),
('BR','America/Campo_Grande'),
('BR','America/Cuiaba'),
('BR','America/Eirunepe'),
('BR','America/Fortaleza'),
('BR','America/Maceio'),
('BR','America/Manaus'),
('BR','America/Noronha'),
('BR','America/Porto_Velho'),
('BR','America/Recife'),
('BR','America/Rio_Branco'),
('BR','America/Santarem'),
('BR','America/Sao_Paulo'),
('BS','America/Nassau'),
('BT','Asia/Thimphu'),
('BV','Europe/Oslo'),
('BW','Africa/Gaborone'),
('BY','Europe/Minsk'),
('BZ','America/Belize'),
('CA','America/Atikokan'),
('CA','America/Blanc-Sablon'),
('CA','America/Cambridge_Bay'),
('CA','America/Creston'),
('CA','America/Dawson'),
('CA','America/Dawson_Creek'),
('CA','America/Edmonton'),
('CA','America/Fort_Nelson'),
('CA','America/Glace_Bay'),
('CA','America/Goose_Bay'),
('CA','America/Halifax'),
('CA','America/Inuvik'),
('CA','America/Iqaluit'),
('CA','America/Moncton'),
('CA','America/Nipigon'),
('CA','America/Pangnirtung'),
('CA','America/Rainy_River'),
('CA','America/Rankin_Inlet'),
('CA','America/Regina'),
('CA','America/Resolute'),
('CA','America/St_Johns'),
('CA','America/Swift_Current'),
('CA','America/Thunder_Bay'),
('CA','America/Toronto'),
('CA','America/Vancouver'),
('CA','America/Whitehorse'),
('CA','America/Winnipeg'),
('CA','America/Yellowknife'),
('CC','Indian/Cocos'),
('CD','Africa/Kinshasa'),
('CD','Africa/Lubumbashi'),
('CF','Africa/Bangui'),
('CG','Africa/Brazzaville'),
('CH','Europe/Zurich'),
('CI','Africa/Abidjan'),
('CK','Pacific/Rarotonga'),
('CL','America/Coyhaique'),
('CL','America/Punta_Arenas'),
('CL','America/Santiago'),
('CL','Pacific/Easter'),
('CM','Africa/Douala'),
('CN','Asia/Shanghai'),
('CN','Asia/Urumqi'),
('CO','America/Bogota'),
('CR','America/Costa_Rica'),
('CU','America/Havana'),
('CV','Atlantic/Cape_Verde'),
('CW','America/Curacao'),
('CX','Indian/Christmas'),
('CY','Asia/Famagusta'),
('CY','Asia/Nicosia'),
('CZ','Europe/Prague'),
('DE','Europe/Berlin'),
('DE','Europe/Busingen'),
('DJ','Africa/Djibouti'),
('DK','Europe/Copenhagen'),
('DM','America/Dominica'),
('DO','America/Santo_Domingo'),
('DZ','Africa/Algiers'),
('EC','America/Guayaquil'),
('EC','Pacific/Galapagos'),
('EE','Europe/Tallinn'),
('EG','Africa/Cairo'),
('EH','Africa/El_Aaiun'),
('ER','Africa/Asmara'),
('ES','Africa/Ceuta'),
('ES','Atlantic/Canary'),
('ES','Europe/Madrid'),
('ET','Africa/Addis_Ababa'),
('FI','Europe/Helsinki'),
('FJ','Pacific/Fiji'),
('FK','Atlantic/Stanley'),
('FM','Pacific/Chuuk'),
('FM','Pacific/Kosrae'),
('FM','Pacific/Pohnpei'),
('FO','Atlantic/Faroe'),
('FR','Europe/Paris'),
('GA','Africa/Libreville'),
('GB','Europe/London'),
('GD','America/Grenada'),
('GE','Asia/Tbilisi'),
('GF','America/Cayenne'),
('GG','Europe/Guernsey'),
('GH','Africa/Accra'),
('GI','Europe/Gibraltar'),
('GL','America/Danmarkshavn'),
('GL','America/Nuuk'),
('GL','America/Scoresbysund'),
('GL','America/Thule'),
('GM','Africa/Banjul'),
('GN','Africa/Conakry'),
('GP','America/Guadeloupe'),
('GQ','Africa/Malabo'),
('GR','Europe/Athens'),
('GS','Atlantic/South_Georgia'),
('GT','America/Guatemala'),
('GU','Pacific/Guam'),
('GW','Africa/Bissau'),
('GY','America/Guyana'),
('HK','Asia/Hong_Kong'),
('HM','Indian/Kerguelen'),
('HN','America/Tegucigalpa'),
('HR','Europe/Zagreb'),
('HT','America/Port-au-Prince'),
('HU','Europe/Budapest'),
('ID','Asia/Jakarta'),
('ID','Asia/Jayapura'),
('ID','Asia/Makassar'),
('ID','Asia/Pontianak'),
('IE','Europe/Dublin'),
('IL','Asia/Jerusalem'),
('IM','Europe/Isle_of_Man'),
('IN','Asia/Kolkata'),
('IO','Indian/Chagos'),
('IQ','Asia/Baghdad'),
('IR','Asia/Tehran'),
('IS','Atlantic/Reykjavik'),
('IT','Europe/Rome'),
('JE','Europe/Jersey'),
('JM','America/Jamaica'),
('JO','Asia/Amman'),
('JP','Asia/Tokyo'),
('KE','Africa/Nairobi'),
('KG','Asia/Bishkek'),
('KH','Asia/Phnom_Penh'),
('KI','Pacific/Enderbury'),
('KI','Pacific/Kiritimati'),
('KI','Pacific/Tarawa'),
('KM','Indian/Comoro'),
('KN','America/St_Kitts'),
('KP','Asia/Pyongyang'),
('KR','Asia/Seoul'),
('KW','Asia/Kuwait'),
('KY','America/Cayman'),
('KZ','Asia/Almaty'),
('KZ','Asia/Aqtau'),
('KZ','Asia/Aqtobe'),
('KZ','Asia/Atyrau'),
('KZ','Asia/Oral'),
('KZ','Asia/Qostanay'),
('KZ','Asia/Qyzylorda'),
('LA','Asia/Vientiane'),
('LB','Asia/Beirut'),
('LC','America/St_Lucia'),
('LI','Europe/Vaduz'),
('LK','Asia/Colombo'),
('LR','Africa/Monrovia'),
('LS','Africa/Maseru'),
('LT','Europe/Vilnius'),
('LU','Europe/Luxembourg'),
('LV','Europe/Riga'),
('LY','Africa/Tripoli'),
('MA','Africa/Casablanca'),
('MA','Africa/El_Aaiun'),
('MC','Europe/Monaco'),
('MD','Europe/Chisinau'),
('ME','Europe/Podgorica'),
('MF','America/Marigot'),
('MG','Indian/Antananarivo'),
('MH','Pacific/Kwajalein'),
('MH','Pacific/Majuro'),
('MK','Europe/Skopje'),
('ML','Africa/Bamako'),
('MM','Asia/Yangon'),
('MN','Asia/Choibalsan'),
('MN','Asia/Hovd'),
('MN','Asia/Ulaanbaatar'),
('MO','Asia/Macau'),
('MP','Pacific/Saipan'),
('MQ','America/Martinique'),
('MR','Africa/Nouakchott'),
('MS','America/Montserrat'),
('MT','Europe/Malta'),
('MU','Indian/Mauritius'),
('MV','Indian/Maldives'),
('MW','Africa/Blantyre'),
('MX','America/Bahia_Banderas'),
('MX','America/Cancun'),
('MX','America/Chihuahua'),
('MX','America/Ciudad_Juarez'),
('MX','America/Hermosillo'),
('MX','America/Matamoros'),
('MX','America/Mazatlan'),
('MX','America/Merida'),
('MX','America/Mexico_City'),
('MX','America/Monterrey'),
('MX','America/Ojinaga'),
('MX','America/Tijuana'),
('MY','Asia/Kuala_Lumpur'),
('MY','Asia/Kuching'),
('MZ','Africa/Maputo'),
('NA','Africa/Windhoek'),
('NC','Pacific/Noumea'),
('NE','Africa/Niamey'),
('NF','Pacific/Norfolk'),
('NG','Africa/Lagos'),
('NI','America/Managua'),
('NL','Europe/Amsterdam'),
('NO','Arctic/Longyearbyen'),
('NO','Europe/Oslo'),
('NP','Asia/Kathmandu'),
('NR','Pacific/Nauru'),
('NU','Pacific/Niue'),
('NZ','Pacific/Auckland'),
('NZ','Pacific/Chatham'),
('OM','Asia/Muscat'),
('PA','America/Panama'),
('PE','America/Lima'),
('PF','Pacific/Gambier'),
('PF','Pacific/Marquesas'),
('PF','Pacific/Tahiti'),
('PG','Pacific/Bougainville'),
('PG','Pacific/Port_Moresby'),
('PH','Asia/Manila'),
('PK','Asia/Karachi'),
('PL','Europe/Warsaw'),
('PM','America/Miquelon'),
('PN','Pacific/Pitcairn'),
('PR','America/Puerto_Rico'),
('PS','Asia/Gaza'),
('PS','Asia/Hebron'),
('PT','Atlantic/Azores'),
('PT','Atlantic/Madeira'),
('PT','Europe/Lisbon'),
('PW','Pacific/Palau'),
('PY','America/Asuncion'),
('QA','Asia/Qatar'),
('RE','Indian/Reunion'),
('RO','Europe/Bucharest'),
('RS','Europe/Belgrade'),
('RU','Asia/Anadyr'),
('RU','Asia/Barnaul'),
('RU','Asia/Chita'),
('RU','Asia/Irkutsk'),
('RU','Asia/Kamchatka'),
('RU','Asia/Khandyga'),
('RU','Asia/Krasnoyarsk'),
('RU','Asia/Magadan'),
('RU','Asia/Novokuznetsk'),
('RU','Asia/Novosibirsk'),
('RU','Asia/Omsk'),
('RU','Asia/Sakhalin'),
('RU','Asia/Srednekolymsk'),
('RU','Asia/Tomsk'),
('RU','Asia/Ust-Nera'),
('RU','Asia/Vladivostok'),
('RU','Asia/Yakutsk'),
('RU','Asia/Yekaterinburg'),
('RU','Europe/Astrakhan'),
('RU','Europe/Kaliningrad'),
('RU','Europe/Kirov'),
('RU','Europe/Moscow'),
('RU','Europe/Samara'),
('RU','Europe/Saratov'),
('RU','Europe/Ulyanovsk'),
('RU','Europe/Volgograd'),
('RW','Africa/Kigali'),
('SA','Asia/Riyadh'),
('SB','Pacific/Guadalcanal'),
('SC','Indian/Mahe'),
('SD','Africa/Khartoum'),
('SE','Europe/Stockholm'),
('SG','Asia/Singapore'),
('SH','Atlantic/St_Helena'),
('SI','Europe/Ljubljana'),
('SJ','Arctic/Longyearbyen'),
('SK','Europe/Bratislava'),
('SL','Africa/Freetown'),
('SM','Europe/San_Marino'),
('SN','Africa/Dakar'),
('SO','Africa/Mogadishu'),
('SR','America/Paramaribo'),
('SS','Africa/Juba'),
('ST','Africa/Sao_Tome'),
('SV','America/El_Salvador'),
('SX','America/Anguilla'),
('SY','Asia/Damascus'),
('SZ','Africa/Mbabane'),
('TA','Atlantic/St_Helena'),
('TC','America/Grand_Turk'),
('TD','Africa/Ndjamena'),
('TF','Indian/Kerguelen'),
('TG','Africa/Lome'),
('TH','Asia/Bangkok'),
('TJ','Asia/Dushanbe'),
('TK','Pacific/Fakaofo'),
('TL','Asia/Dili'),
('TM','Asia/Ashgabat'),
('TN','Africa/Tunis'),
('TO','Pacific/Tongatapu'),
('TR','Europe/Istanbul'),
('TT','America/Port_of_Spain'),
('TV','Pacific/Funafuti'),
('TW','Asia/Taipei'),
('TZ','Africa/Dar_es_Salaam'),
('UA','Europe/Kyiv'),
('UA','Europe/Simferopol'),
('UA','Europe/Uzhgorod'),
('UA','Europe/Zaporozhye'),
('UG','Africa/Kampala'),
('UM','Pacific/Midway'),
('UM','Pacific/Wake'),
('US','America/Adak'),
('US','America/Anchorage'),
('US','America/Boise'),
('US','America/Chicago'),
('US','America/Denver'),
('US','America/Detroit'),
('US','America/Indiana/Indianapolis'),
('US','America/Indiana/Knox'),
('US','America/Indiana/Marengo'),
('US','America/Indiana/Petersburg'),
('US','America/Indiana/Tell_City'),
('US','America/Indiana/Vevay'),
('US','America/Indiana/Vincennes'),
('US','America/Indiana/Winamac'),
('US','America/Juneau'),
('US','America/Kentucky/Louisville'),
('US','America/Kentucky/Monticello'),
('US','America/Los_Angeles'),
('US','America/Menominee'),
('US','America/Metlakatla'),
('US','America/New_York'),
('US','America/Nome'),
('US','America/North_Dakota/Beulah'),
('US','America/North_Dakota/Center'),
('US','America/North_Dakota/New_Salem'),
('US','America/Phoenix'),
('US','America/Sitka'),
('US','America/Yakutat'),
('US','Pacific/Honolulu'),
('UY','America/Montevideo'),
('UZ','Asia/Samarkand'),
('UZ','Asia/Tashkent'),
('VA','Europe/Vatican'),
('VC','America/St_Vincent'),
('VE','America/Caracas'),
('VG','America/Tortola'),
('VI','America/St_Thomas'),
('VN','Asia/Ho_Chi_Minh'),
('VU','Pacific/Efate'),
('WF','Pacific/Wallis'),
('WS','Pacific/Apia'),
('XK','Europe/Belgrade'),
('YE','Asia/Aden'),
('YT','Indian/Mayotte'),
('ZA','Africa/Johannesburg'),
('ZM','Africa/Lusaka'),
('ZW','Africa/Harare')
on conflict (country_code, timezone) do nothing;

update public.timemate_country_timezones tz
set is_default = (tz.timezone = catalog.default_timezone)
from public.timemate_country_catalog catalog
where catalog.country_code = tz.country_code;

do $$
begin
  if exists (
    select 1 from public.timemate_country_catalog c
    where not exists (
      select 1 from public.timemate_country_timezones tz
      where tz.country_code = c.country_code and tz.is_default
    )
  ) then
    raise exception 'Country catalog has a default time zone missing from the supported time zone list';
  end if;
end $$;

alter table public.timemate_country_timezones enable row level security;
revoke all on public.timemate_country_timezones from anon, authenticated;

create or replace function public.timemate_sync_profile_country_fields()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_currency text;
  v_default_timezone text;
  v_timezone_valid boolean;
begin
  select c.default_currency, c.default_timezone
    into v_currency, v_default_timezone
  from public.timemate_country_catalog c
  where c.country_code = upper(new.country_code)
    and c.is_enabled = true;

  if v_currency is null then
    raise exception 'Selected country is not available in TimeMate country settings';
  end if;

  new.country_code := upper(new.country_code);
  select exists (
    select 1 from public.timemate_country_timezones tz
    where tz.country_code = new.country_code
      and tz.timezone = new.timezone
  ) into v_timezone_valid;

  if not v_timezone_valid then
    if tg_op = 'INSERT' or new.country_code is distinct from old.country_code or new.timezone is null then
      new.timezone := v_default_timezone;
    else
      raise exception 'Selected time zone does not belong to the selected country';
    end if;
  end if;

  -- Currency is authoritative from the selected country, never client supplied.
  new.preferred_currency := v_currency;
  return new;
end;
$$;

drop trigger if exists timemate_profiles_country_integrity on public.profiles;
create trigger timemate_profiles_country_integrity
before insert or update of country_code, timezone, preferred_currency
on public.profiles
for each row execute function public.timemate_sync_profile_country_fields();

create or replace function public.timemate_enforce_companion_country_from_profile()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_profile public.profiles%rowtype;
  v_currency_changed boolean;
begin
  select * into v_profile
  from public.profiles
  where id = new.user_id;

  if not found then
    raise exception 'A valid user profile is required before creating a companion profile';
  end if;

  v_currency_changed := (tg_op = 'UPDATE' and new.currency_code is distinct from v_profile.preferred_currency);
  new.country_code := v_profile.country_code;
  new.currency_code := v_profile.preferred_currency;
  new.timezone := v_profile.timezone;
  new.region := v_profile.region;

  if tg_op = 'UPDATE' and old.currency_code is distinct from v_profile.preferred_currency then
    new.is_available := false;
  end if;

  return new;
end;
$$;

drop trigger if exists timemate_companion_country_integrity on public.companion_profiles;
create trigger timemate_companion_country_integrity
before insert or update of user_id, country_code, currency_code, timezone, region
on public.companion_profiles
for each row execute function public.timemate_enforce_companion_country_from_profile();

create or replace function public.timemate_sync_companion_location_after_profile_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.country_code is distinct from old.country_code
     or new.preferred_currency is distinct from old.preferred_currency
     or new.timezone is distinct from old.timezone
     or new.region is distinct from old.region then
    update public.companion_profiles cp
    set country_code = new.country_code,
        currency_code = new.preferred_currency,
        timezone = new.timezone,
        region = new.region,
        is_available = case
          when cp.currency_code is distinct from new.preferred_currency then false
          else cp.is_available
        end,
        updated_at = now()
    where cp.user_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists timemate_profiles_sync_companion_location on public.profiles;
create trigger timemate_profiles_sync_companion_location
after update of country_code, preferred_currency, timezone, region
on public.profiles
for each row execute function public.timemate_sync_companion_location_after_profile_change();

-- Repair only impossible legacy currency values; do not change existing user countries or time zones.
update public.profiles p
set preferred_currency = c.default_currency
from public.timemate_country_catalog c
where c.country_code = p.country_code
  and p.preferred_currency is distinct from c.default_currency;

update public.companion_profiles cp
set country_code = p.country_code,
    currency_code = p.preferred_currency,
    timezone = p.timezone,
    region = p.region,
    is_available = case
      when cp.currency_code is distinct from p.preferred_currency then false
      else cp.is_available
    end,
    updated_at = now()
from public.profiles p
where p.id = cp.user_id
  and (
    cp.country_code is distinct from p.country_code
    or cp.currency_code is distinct from p.preferred_currency
    or cp.timezone is distinct from p.timezone
    or cp.region is distinct from p.region
  );

commit;
