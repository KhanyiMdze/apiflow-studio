pipeline {
    agent any

    environment {
        // Explicit Windows tool paths — Jenkins service runs with minimal PATH
        PATH = "C:\\Windows\\System32;C:\\Windows;C:\\Windows\\System32\\WindowsPowerShell\\v1.0;C:\\Program Files\\nodejs;C:\\Users\\mqadmin\\AppData\\Local\\Programs\\DockerDesktop\\resources\\bin;${env.PATH}"

        QUAY_REGISTRY  = 'quay.io'
        QUAY_ORG       = 'khanyisa_mdze'
        IMAGE_SERVER   = 'apiflow-studio-server'
        IMAGE_WEB      = 'apiflow-studio-web'
        IMAGE_TAG      = "v${env.BUILD_NUMBER}"
        OPENSHIFT_NS   = 'khanyisa-mdze-dev'
        OPENSHIFT_API  = 'https://api.rm1.0a51.p1.openshiftapps.com:6443'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Install & Build') {
            steps {
                bat 'node --version'
                bat 'npm --version'
                bat 'call npm ci'
                bat 'call npm run build -w apps/server'
                bat 'call npm run build -w apps/web'
            }
        }

        stage('Docker Build & Push') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'quay-token',
                    usernameVariable: 'QUAY_USER',
                    passwordVariable: 'QUAY_PASS'
                )]) {
                    bat "echo ${QUAY_PASS}| docker login ${QUAY_REGISTRY} -u ${QUAY_USER} --password-stdin"

                    bat "docker build -f apps/server/Dockerfile -t ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_SERVER}:${IMAGE_TAG} -t ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_SERVER}:latest ."
                    bat "docker build -f apps/web/Dockerfile -t ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_WEB}:${IMAGE_TAG} -t ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_WEB}:latest ."

                    bat "docker push ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_SERVER}:${IMAGE_TAG}"
                    bat "docker push ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_SERVER}:latest"
                    bat "docker push ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_WEB}:${IMAGE_TAG}"
                    bat "docker push ${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_WEB}:latest"
                }
            }
        }

        stage('Deploy to OpenShift') {
            steps {
                script {
                    // Download oc binary using FULL PowerShell path (Jenkins service PATH is minimal)
                    bat "\"C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe\" -Command \"Invoke-WebRequest -Uri https://mirror.openshift.com/pub/openshift-v4/clients/ocp/stable/openshift-client-windows.zip -OutFile oc.zip\""

                    bat "\"C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe\" -Command \"Expand-Archive -Path oc.zip -DestinationPath . -Force\""

                    withCredentials([string(
                        credentialsId: 'sandbox-openshift-token2',
                        variable: 'OC_TOKEN'
                    )]) {
                        bat "oc.exe login --token=${OC_TOKEN} --server=${OPENSHIFT_API} --insecure-skip-tls-verify=true"
                    }

                    bat "oc.exe project ${OPENSHIFT_NS}"

                    // Apply both manifests with image tag substitution
                    def serverYaml = readFile('deploy/server.yaml')
                    serverYaml = serverYaml.replaceAll('\\$\\{IMAGE\\}', "${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_SERVER}:${IMAGE_TAG}")
                    writeFile file: 'temp-server.yaml', text: serverYaml

                    def webYaml = readFile('deploy/web.yaml')
                    webYaml = webYaml.replaceAll('\\$\\{IMAGE\\}', "${QUAY_REGISTRY}/${QUAY_ORG}/${IMAGE_WEB}:${IMAGE_TAG}")
                    writeFile file: 'temp-web.yaml', text: webYaml

                    // Delete existing deployments/services to avoid label conflicts on re-runs
                    bat "oc.exe delete deployment.apps/apiflow-server service/server --ignore-not-found=true"
                    bat "oc.exe delete deployment.apps/apiflow-web service/web route.route.openshift.io/apiflow-web --ignore-not-found=true"

                    bat "oc.exe create -f temp-server.yaml"
                    bat "oc.exe create -f temp-web.yaml"

                    bat "oc.exe get all"
                    bat "oc.exe get route"
                }
            }
        }
    }
}
