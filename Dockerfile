# Example Dockerfile to build an image with Java, Android SDK command-line tools and Gradle.
# This is an illustrative starting point — developing a reliable Android build image requires tuning and caching.

FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive

# Install basic packages
RUN apt-get update && apt-get install -y --no-install-recommends \
  openjdk-17-jdk wget unzip curl git ca-certificates build-essential procps python3-pip && \
  rm -rf /var/lib/apt/lists/*

# Android SDK root
ENV ANDROID_SDK_ROOT=/opt/android-sdk
RUN mkdir -p ${ANDROID_SDK_ROOT}/cmdline-tools

# Install Android command-line tools
WORKDIR /opt
RUN wget -q https://dl.google.com/android/repository/commandlinetools-linux-9477386_latest.zip -O cmdline-tools.zip \
  && unzip cmdline-tools.zip -d ${ANDROID_SDK_ROOT}/cmdline-tools \
  && rm cmdline-tools.zip

ENV PATH=${PATH}:${ANDROID_SDK_ROOT}/cmdline-tools/tools/bin:${ANDROID_SDK_ROOT}/platform-tools

# Accept licenses (non-interactive)
RUN yes | ${ANDROID_SDK_ROOT}/cmdline-tools/tools/bin/sdkmanager --sdk_root=${ANDROID_SDK_ROOT} --licenses || true

# Install required SDK packages (adjust versions as needed)
RUN ${ANDROID_SDK_ROOT}/cmdline-tools/tools/bin/sdkmanager --sdk_root=${ANDROID_SDK_ROOT} \
  "platform-tools" "platforms;android-33" "build-tools;33.0.2" "ndk;25.2.9519653" || true

# Install gradle (wrapper usually used in projects; this is optional)
RUN apt-get update && apt-get install -y gradle && rm -rf /var/lib/apt/lists/*

# App code
WORKDIR /usr/src/app
COPY . .

# Install node modules (used by the server)
RUN apt-get update && apt-get install -y nodejs npm && npm install --production && rm -rf /var/lib/apt/lists/*

ENV PORT=4000
EXPOSE 4000

# Start server
CMD ["node", "server/index.cjs"]
