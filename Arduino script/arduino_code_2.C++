// 🧠 BrainAware 1-Channel EEG Acquisition
// Hardware: Arduino Uno/Nano + BioAmp EXG Pill (A0)
// Sample Rate: 250 Hz (Hardware Timer Interrupt)
// Baud Rate: 115200

volatile bool sampleFlag = false;

void setup() {
  // 1. Start high-speed serial communication
  Serial.begin(115200);

  // 2. Disable global interrupts while configuring
  cli();

  // 3. Clear Timer1 control registers
  TCCR1A = 0;
  TCCR1B = 0;

  // 4. Set compare match register for exactly 250 Hz
  // Clock: 16 MHz. Prescaler: 64. Target: 250 Hz.
  // Formula: (16,000,000 / (64 * 250)) - 1 = 999
  OCR1A = 999;

  // 5. Turn on CTC (Clear Timer on Compare Match) mode
  TCCR1B |= (1 << WGM12);

  // 6. Set CS11 and CS10 bits for 64 prescaler
  TCCR1B |= (1 << CS11) | (1 << CS10);

  // 7. Enable timer compare interrupt
  TIMSK1 |= (1 << OCIE1A);

  // 8. Re-enable global interrupts
  sei();
}

// 9. Interrupt Service Routine: Fires exactly 250 times per second
ISR(TIMER1_COMPA_vect) {
  sampleFlag = true;
}

void loop() {
  // 10. When the flag is raised, read the pin and send data immediately
  if (sampleFlag) {
    sampleFlag = false; // Reset flag
    
    // Read the EXG Pill on Analog Pin 0
    int eegValue = analogRead(A0);
    
    // Send to Python over Serial
    Serial.println(eegValue);
  }
}