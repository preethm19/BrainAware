volatile bool sampleFlag = false;

void setup() {
  Serial.begin(115200);

  // Disable interrupts
  cli();

  // Timer1 setup (16-bit timer)
  TCCR1A = 0;
  TCCR1B = 0;

  // Set compare match register for 4 ms
  // 16 MHz / 64 prescaler = 250000 counts/sec
  // 4 ms → 1000 counts
  OCR1A = 1000;

  // CTC mode
  TCCR1B |= (1 << WGM12);

  // Prescaler 64
  TCCR1B |= (1 << CS11) | (1 << CS10);

  // Enable timer compare interrupt
  TIMSK1 |= (1 << OCIE1A);

  // Enable interrupts
  sei();
}

ISR(TIMER1_COMPA_vect) {
  sampleFlag = true;
}

void loop() {
  if (sampleFlag) {
    sampleFlag = false;

    int value = analogRead(A0);
    Serial.println(value);
  }
}