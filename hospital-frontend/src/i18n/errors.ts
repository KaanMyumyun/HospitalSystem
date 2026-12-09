import {
  ApiError,
  ForbiddenError,
  NetworkError,
  RequestTimeoutError,
  ServiceBusyError,
  SessionExpiredError,
  TooManyRequestsError,
} from '../api/client'
import type { DayOfWeek } from '../api/client'
import { getI18n, type I18n } from './useI18n'

const english: Record<string, string> = {
  'Invalid credentials': 'Wrong username or password.',
  'Account awaiting approval': 'This account is waiting for an administrator to give it a role. Ask them, then sign in again.',
}

const bulgarian: Record<string, string> = {
  'Invalid credentials': 'Грешно потребителско име или парола.',
  'Account awaiting approval': 'Профилът чака администратор да му даде роля. Обърнете се към него и влезте отново.',
  'Name and password are required': 'Въведете потребителско име и парола.',
  'Demo login is not available': 'Демо входът не е включен на този сървър.',
  'Sign in again: a session lasts at most 12 hours': 'Влезте отново: една сесия трае най-много 12 часа.',
  'Sign in again to carry on': 'Влезте отново, за да продължите.',
  'Token has been revoked': 'Сесията вече не е валидна. Влезте отново.',
  'Invalid token': 'Сесията вече не е валидна. Влезте отново.',
  'Sign in to change your password': 'Влезте, за да смените паролата си.',
  'Sign in to create appointments': 'Влезте, за да записвате часове.',
  "Can't reach the server. Check the connection and try again in a moment.":
    'Няма връзка със сървъра. Проверете връзката и опитайте отново след малко.',
  'Request timed out. Please try again.': 'Сървърът не отговори навреме. Опитайте отново.',
  'Doctor already booked for that time slot': 'Този час при лекаря вече е зает.',
  'Appointments cannot be booked in the past': 'Не може да се записва час в миналото.',
  "Appointment time is outside the doctor's working hours": 'Часът е извън работното време на лекаря.',
  'Doctor is not available for booking': 'Лекарят не приема записвания в момента.',
  'This doctor is not active': 'Този лекар не е активен.',
  'This department is not active': 'Това отделение не е активно.',
  'Department is not active': 'Отделението не е активно.',
  "Doctor's department is not active": 'Отделението на лекаря не е активно.',
  'Doctor has no schedule': 'Лекарят няма работно време.',
  'Patient not found': 'Пациентът не е намерен.',
  'Appointment not found': 'Часът не е намерен.',
  'Doctor not found': 'Лекарят не е намерен.',
  'Department not found': 'Отделението не е намерено.',
  'User not found': 'Потребителят не е намерен.',
  'Schedule not found': 'Работното време не е намерено.',
  'Time off not found': 'Отсъствието не е намерено.',
  'Department already exists': 'Вече има отделение с това име.',
  'Name already exists': 'Това потребителско име вече е заето.',
  'Department name is required': 'Въведете име на отделението.',
  'Department name must be 100 characters or fewer': 'Името на отделението може да е най-много 100 знака.',
  'Patient name is required': 'Въведете името на пациента.',
  'Patient name must be 50 characters or fewer': 'Името на пациента може да е най-много 50 знака.',
  'Phone number must be 20 characters or fewer': 'Телефонният номер може да е най-много 20 знака.',
  'Phone number is required': 'Въведете телефонен номер.',
  'Phone number must contain 7 to 15 digits and no letters': 'Телефонният номер трябва да има от 7 до 15 цифри и да няма букви.',
  'Date of birth is required': 'Въведете дата на раждане.',
  'Date of birth cannot be in the future': 'Датата на раждане не може да е в бъдещето.',
  'Date of birth cannot be after the appointment date': 'Датата на раждане не може да е след датата на часа.',
  'Choose a patient on file or a new patient, not both': 'Изберете пациент от картотеката или нов пациент, не и двете.',
  'These details partly match a patient on file. Book for that patient, or register a new one.':
    'Данните частично съвпадат с пациент от картотеката. Запишете час за него или регистрирайте нов пациент.',
  'Only scheduled appointments can be cancelled': 'Могат да се отменят само записани часове.',
  'Only scheduled appointments can be moved': 'Могат да се местят само записани часове.',
  'Past appointments cannot be cancelled': 'Минали часове не могат да се отменят.',
  'Past appointments cannot be moved': 'Минали часове не могат да се местят.',
  'Appointment already canceled': 'Часът вече е отменен.',
  'The appointment is already at that time': 'Часът вече е в това време.',
  'Cancellation reason is required': 'Посочете причина за отмяната.',
  'A reason is required to cancel the affected bookings': 'Посочете причина за отмяната на засегнатите часове.',
  'The cancellation reason must be 500 characters or fewer': 'Причината може да е най-много 500 знака.',
  'A cancelled appointment cannot be marked': 'Отменен час не може да се отбелязва.',
  'An appointment can only be marked once it has started': 'Часът може да се отбележи едва след като е започнал.',
  'An appointment can only be marked completed or no-show': 'Часът може да се отбележи само като прегледан или неявил се.',
  'Doctors can only mark their own appointments': 'Лекарите отбелязват само своите часове.',
  'You cannot change your own role': 'Не можете да смените собствената си роля.',
  'Cannot demote the last remaining admin': 'Не може да се смени ролята на последния администратор.',
  'Demo accounts cannot change role': 'Демо профилите не могат да сменят роля.',
  'User already has this role': 'Потребителят вече има тази роля.',
  'Only pending users or doctors can be made a doctor': 'Само чакащи потребители или лекари могат да станат лекари.',
  'Choose a department for the new doctor': 'Изберете отделение за новия лекар.',
  'Already in that department': 'Лекарят вече е в това отделение.',
  'Doctor already has this status': 'Лекарят вече е в това състояние.',
  'Only users with the Doctor role can be activated': 'Само потребители с роля „Лекар“ могат да бъдат активирани.',
  'Cannot schedule an inactive doctor': 'Не може да се зададе работно време на неактивен лекар.',
  'Cannot schedule a doctor in an inactive department': 'Не може да се зададе работно време на лекар в неактивно отделение.',
  'Doctor already has a schedule. Edit the existing schedule instead': 'Лекарят вече има работно време. Редактирайте него.',
  'Start hour must be before end hour': 'Началото трябва да е преди края.',
  'Start hour must be between 0 and 23': 'Началният час трябва да е между 0 и 23.',
  'End hour must be between 1 and 24': 'Крайният час трябва да е между 1 и 24.',
  'Slot duration must be between 5 and 120 minutes': 'Продължителността на един час трябва да е между 5 и 120 минути.',
  'Slot duration must fit evenly inside the schedule window': 'Работното време трябва да се дели точно на часове с тази продължителност.',
  'Choose at least one working day': 'Изберете поне един работен ден.',
  'Working days must be days of the week': 'Работните дни трябва да са дни от седмицата.',
  'Give the break both a start and an end': 'Задайте и начало, и край на почивката.',
  'The break must start before it ends': 'Почивката трябва да започва, преди да свърши.',
  'The break must be inside the working hours': 'Почивката трябва да е в работното време.',
  'The break cannot take the whole working day': 'Почивката не може да заема целия работен ден.',
  'The first and the last day are required': 'Посочете първия и последния ден.',
  'The last day cannot be before the first': 'Последният ден не може да е преди първия.',
  'Time off can be at most a year long': 'Отсъствието може да е най-много една година.',
  'The reason must be 200 characters or fewer': 'Причината може да е най-много 200 знака.',
  'Time off cannot end in the past': 'Отсъствието не може да завършва в миналото.',
  'Password must be at least 8 characters long': 'Паролата трябва да е поне 8 знака.',
  'The current password is not correct': 'Текущата парола не е вярна.',
  'The new password must be different from the current one': 'Новата парола трябва да е различна от текущата.',
  'Demo accounts have no password to change': 'Демо профилите нямат парола за смяна.',
  'No password entered': 'Не е въведена парола.',
  'Username must start with a letter and use only letters, numbers, dots, hyphens, or underscores':
    'Потребителското име трябва да започва с буква и да съдържа само букви, цифри, точки, тирета или долни черти.',
  'Username must be at most 50 characters.': 'Потребителското име може да е най-много 50 знака.',
  'Username must be at least 3 characters long': 'Потребителското име трябва да е поне 3 знака.',
  'Nothing to change': 'Няма какво да се промени.',
  'The server is busy. Please try again in a few seconds.': 'Сървърът е зает. Опитайте отново след няколко секунди.',
  'Too many requests. Please wait a moment and try again.': 'Твърде много заявки. Изчакайте малко и опитайте отново.',
  'This conflicts with a change made at the same time. Refresh and try again.':
    'Това се засича с промяна, направена в същия момент. Обновете и опитайте отново.',
  'The time window can be at most 42 days': 'Периодът може да е най-много 42 дни.',
  'Doctor is required': 'Изберете лекар.',
  'Doctor id, from and to are required': 'Посочете лекар, начало и край на периода.',
  'From and to are required': 'Посочете начало и край на периода.',
  'To must be after from': 'Краят на периода трябва да е след началото.',
  'Status is required': 'Изберете състояние.',
  'Department status is required': 'Изберете състояние на отделението.',
  'Doctor status is required': 'Изберете състояние на лекаря.',
  'Invalid role': 'Невалидна роля.',
  'Appointment time is required': 'Изберете час.',
}

const dayNames: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

type Pattern = [RegExp, (match: RegExpExecArray, i18n: I18n) => string]

const bulgarianPatterns: Pattern[] = [
  [
    /^Too many wrong passwords\. Try again in (\d+) minutes?$/,
    (match) => {
      const minutes = Number(match[1])
      return `Твърде много грешни пароли. Опитайте отново след ${minutes} ${minutes === 1 ? 'минута' : 'минути'}.`
    },
  ],
  [/^The doctor is away on (\d{4}-\d{2}-\d{2})$/, (match, { fmt }) => `Лекарят отсъства на ${fmt.dateOnly(match[1] ?? '', 'long')}.`],
  [
    /^The doctor does not work on (\w+)s$/,
    (match, { fmt }) => {
      const day = dayNames.find((name) => name === match[1])
      if (!day) return 'Лекарят не работи в този ден.'
      const name = fmt.weekday(day, 'long')
      return `Лекарят не работи ${/^[вф]/i.test(name) ? 'във' : 'в'} ${name}.`
    },
  ],
  [/^Appointment time falls in the doctor's break, (\d\d:\d\d)-(\d\d:\d\d)$/, (match) => `Часът попада в почивката на лекаря, ${match[1]}–${match[2]}.`],
  [
    /^Appointment time must be the start of one of the doctor's (\d+)-minute slots$/,
    (match) => `Часът трябва да е в началото на някой от ${match[1]}-минутните часове на лекаря.`,
  ],
  [
    /^This overlaps time off from (\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})$/,
    (match, { fmt }) => `Това се застъпва с отсъствие от ${fmt.dateOnly(match[1] ?? '')} до ${fmt.dateOnly(match[2] ?? '')}.`,
  ],
  [
    /^The appointment is already marked (completed|no-show)$/,
    (match) => `Часът вече е отбелязан като ${match[1] === 'completed' ? '„Прегледан“' : '„Неявил се“'}.`,
  ],
  [/^You are not allowed to /, () => 'Нямате право да направите това.'],
  [/^Not allowed to /, () => 'Нямате достъп до това.'],
  [/^Page (size )?must be between/, () => 'Невалидна страница.'],
]

export function translateServerText(text: string, i18n: I18n = getI18n()) {
  const trimmed = text.trim()
  if (i18n.lang === 'en') return english[trimmed] ?? trimmed
  const exact = bulgarian[trimmed] ?? bulgarian[trimmed.replace(/\.$/, '')]
  if (exact) return exact
  for (const [pattern, render] of bulgarianPatterns) {
    const match = pattern.exec(trimmed)
    if (match) return render(match, i18n)
  }
  return i18n.t.errors.serverSaid(trimmed)
}

export function describeError(error: unknown, i18n: I18n = getI18n()) {
  const { t } = i18n
  if (error instanceof NetworkError) return t.errors.unreachable
  if (error instanceof RequestTimeoutError) return t.errors.timeout
  if (error instanceof SessionExpiredError) return t.errors.sessionExpired
  if (error instanceof ForbiddenError) return error.demo ? t.errors.demoForbidden : t.errors.forbidden
  if (error instanceof TooManyRequestsError) return t.errors.tooMany(error.retryAfterSeconds ?? 5)
  if (error instanceof ServiceBusyError) return t.errors.busy
  if (error instanceof ApiError) {
    if (error.status >= 500) return t.errors.server
    return translateServerText(error.message, i18n)
  }
  if (error instanceof Error && error.message) return translateServerText(error.message, i18n)
  return t.errors.unknown
}
