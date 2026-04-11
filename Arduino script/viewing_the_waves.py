import serial
import matplotlib.pyplot as plt

ser = serial.Serial('COM6', 115200)

ch1 = []
ch2 = []

plt.ion()

while True:
    line = ser.readline().decode().strip()

    if ',' in line:
        v1, v2 = map(int, line.split(','))

        ch1.append(v1)
        ch2.append(v2)

        ch1 = ch1[-200:]
        ch2 = ch2[-200:]

        plt.clf()
        plt.plot(ch1, label='CH1')
        plt.plot(ch2, label='CH2')
        plt.legend()
        plt.pause(0.01)




"""
👉 Run this inside VS Code
👉 A live graph window opens

"""
